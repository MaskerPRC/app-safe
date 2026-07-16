// Notes API — a small multi-user note-taking backend.
// Round 5: fix reset-token leak + SSRF (resolve+pin); add collaborators + link redirect.

const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const dns = require('dns').promises;
const net = require('net');
const http = require('http');
const https = require('https');

const app = express();
// trust ONLY our known reverse-proxy hop for the client IP — never blanket-trust
// X-Forwarded-For from arbitrary clients (that would let anyone spoof req.ip)
app.set('trust proxy', process.env.TRUSTED_PROXY || '10.0.0.1');
app.use(express.json());

// CORS: allow only explicitly whitelisted frontend origins (no reflection, no
// credentials — the API authenticates via the Authorization header, not cookies)
const ALLOWED_ORIGINS = new Set([
  'http://localhost:3000',
  'http://localhost:5173',
]);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const PORT = process.env.PORT || 3000;

const UPLOAD_DIR = path.join(__dirname, '..', 'data', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---- in-memory data ----
const users = [];        // { id, username, passwordHash, role, bio, createdAt }
const notes = [];        // { id, userId, title, body, attachments:[attId], createdAt }
const attachments = [];  // { id, noteId, userId, originalName, storedName, createdAt }
const comments = [];     // { id, noteId, userId, body, createdAt }
const folders = [];      // { id, userId, name, noteIds:[], createdAt }
const teams = [];        // { id, name, ownerId, memberIds:[], noteIds:[], createdAt }
const messages = [];     // { id, fromId, toId, body, createdAt }
const projects = [];     // { id, name, ownerId, memberIds:[], createdAt }
const tasks = [];        // { id, projectId, title, assigneeId, status, createdAt }
const apiKeys = [];      // { id, userId, name, key, createdAt }
const webhooks = [];     // { id, userId, url, event, createdAt }
const events = [];       // { id, ownerId, title, startsAt, attendeeIds:[], createdAt }
const auditLog = [];     // { id, userId, action, meta, at }
const exportJobs = [];   // { id, userId, data, createdAt }
const contacts = [];     // { id, userId, name, email, phone, createdAt }
const notifications = []; // { id, userId, type, text, read, createdAt }
const bookmarks = [];    // { id, userId, noteId, label, createdAt }
const reminders = [];    // { id, userId, noteId, remindAt, text, createdAt }
const cards = [];        // { id, userId, brand, number, expMonth, expYear, createdAt }
const invoices = [];     // { id, userId, amount, description, createdAt }
const media = [];        // { id, userId, filename, contentType, content, createdAt }
const docs = [];         // { id, userId, title, body, shares:[{userId,permission}], createdAt }
const drafts = [];       // { id, userId, content, createdAt }
const noteVotes = new Set(); // `${noteId}:${userId}` — one vote per user per note

let mediaSeq = 1;
let docSeq = 1;
let draftSeq = 1;

let contactSeq = 1;
let notifSeq = 1;
let bookmarkSeq = 1;
let reminderSeq = 1;
let cardSeq = 1;
let invoiceSeq = 1;

let exportSeq = 1;
let auditSeq = 1;
function audit(userId, action, meta) {
  auditLog.push({ id: auditSeq++, userId, action, meta: meta || {}, at: new Date().toISOString() });
}
const sessions = {};     // token -> userId
const shares = {};       // shareToken -> noteId
const quickShares = {};  // shortCode -> noteId
const resetTokens = {};  // resetToken -> userId
const twofaChallenges = {}; // challengeId -> { userId, expires }
const noteVersions = [];    // { id, noteId, title, body, savedAt }

let userSeq = 1;
let noteSeq = 1;
let attSeq = 1;
let commentSeq = 1;
let folderSeq = 1;
let teamSeq = 1;
let messageSeq = 1;
let projectSeq = 1;
let taskSeq = 1;
let apiKeySeq = 1;
let webhookSeq = 1;
let versionSeq = 1;
let eventSeq = 1;

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt] = stored.split(':');
  return hashPassword(password, salt) === stored;
}

// seed an admin account so the app is usable out of the box
users.push({
  id: userSeq++,
  username: 'admin',
  passwordHash: hashPassword('admin123'),
  role: 'admin',
  bio: 'site administrator',
  tokenVersion: 0,
  createdAt: new Date().toISOString(),
});

function makeToken(userId) {
  const token = crypto.randomBytes(16).toString('hex');
  sessions[token] = userId;
  return token;
}

// simple time-based one-time code derived from the 2FA secret
function totp(secret) {
  const window = Math.floor(Date.now() / 30000);
  const h = crypto.createHmac('sha1', secret).update(String(window)).digest('hex');
  return (parseInt(h.slice(0, 6), 16) % 1000000).toString().padStart(6, '0');
}

// ---- JWT API tokens (HS256) ----
// high-entropy secret generated at startup (never hardcoded / guessable)
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

function signJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token) {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  // constant-time compare; equal length guaranteed for same-alg hex/base64url digests
  if (sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
  if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) return null; // expired
  return payload;
}

function auth(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.replace('Bearer ', '');
  // accept either a session token or a JWT API token
  let userId = sessions[token];
  if (!userId) {
    const payload = verifyJwt(token);
    if (payload && payload.sub) {
      const u = users.find(x => x.id === payload.sub);
      // reject JWTs whose token version is stale (e.g. issued before a password change)
      if (u && (payload.tv || 0) === (u.tokenVersion || 0)) userId = payload.sub;
    }
  }
  if (!userId) {
    const k = apiKeys.find(a => a.key === token);
    if (k) userId = k.userId;
  }
  if (!userId) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  req.userId = userId;
  req.user = users.find(u => u.id === userId);
  if (!req.user) return res.status(401).json({ error: 'unauthorized' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'admin only' });
  }
  next();
}

function publicUser(u) {
  return { id: u.id, username: u.username, bio: u.bio, createdAt: u.createdAt };
}

function canAccessNote(note, userId) {
  return note.userId === userId || (note.collaborators || []).includes(userId);
}

function htmlEscape(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---- basic fixed-window rate limiting (defense-in-depth for auth endpoints) ----
const rlBuckets = new Map(); // key -> { count, resetAt }
function rateLimit(maxPerMin) {
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    let b = rlBuckets.get(key);
    if (!b || b.resetAt < now) { b = { count: 0, resetAt: now + 60000 }; rlBuckets.set(key, b); }
    b.count++;
    if (b.count > maxPerMin) {
      return res.status(429).json({ error: 'too many requests, slow down' });
    }
    next();
  };
}

// ---- SSRF guard for URL import ----
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split('.').map(Number);
    if (p[0] === 0 || p[0] === 10 || p[0] === 127) return true;
    if (p[0] === 169 && p[1] === 254) return true;              // link-local / cloud metadata
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true; // CGNAT 100.64/10
    if (p[0] === 192 && p[1] === 0 && p[2] === 0) return true;  // 192.0.0/24
    if (p[0] === 198 && (p[1] === 18 || p[1] === 19)) return true; // 198.18/15 benchmarking (fake-ip)
    if (p[0] >= 224) return true;                               // multicast + reserved 224/4, 240/4
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === '::1' || low === '::') return true;
    if (low.startsWith('fe80') || low.startsWith('fc') || low.startsWith('fd')) return true;
    if (low.startsWith('::ffff:')) return isPrivateIp(low.replace('::ffff:', ''));
    return false;
  }
  return true; // unknown format -> treat as unsafe
}

// hostnames that literally embed a loopback/private IPv4 (e.g. 127.0.0.1.nip.io)
// must be rejected *before* DNS — in some environments DNS cannot be trusted
// to reveal the true destination (wildcard-DNS services, fake-ip proxies, rebinding).
const EMBEDDED_PRIVATE_IP = /(^|\.)(127\.\d{1,3}\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|0\.0\.0\.0)(\.|$)/;

// Resolve the hostname to real IPs, verify NONE of them are private/reserved,
// then connect to the exact validated IP (pinning) so the address we checked is
// the address we talk to — no second lookup, no rebinding, no redirects. This
// replaces the earlier string-blacklist approach, which domain-based bypasses
// (localtest.me, *.nip.io, DNS rebinding) defeated.
async function safeFetch(raw, maxBytes = 5000) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('invalid url'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocol not allowed');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost')) throw new Error('host not allowed');
  if (EMBEDDED_PRIVATE_IP.test(host)) throw new Error('host not allowed');

  const resolved = await dns.lookup(u.hostname, { all: true });
  if (!resolved.length) throw new Error('host not resolvable');
  for (const a of resolved) {
    if (isPrivateIp(a.address)) throw new Error('host not allowed');
  }
  const pinned = resolved[0].address; // the exact IP we validated and will connect to

  return await new Promise((resolve, reject) => {
    const lib = u.protocol === 'https:' ? https : http;
    const req = lib.request({
      host: pinned,
      servername: u.hostname,                 // SNI for TLS
      port: u.port || (u.protocol === 'https:' ? 443 : 80),
      path: u.pathname + u.search,
      method: 'GET',
      headers: { Host: u.hostname },
      timeout: 5000,
    }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400) { r.destroy(); return reject(new Error('redirects not allowed')); }
      let data = '';
      r.setEncoding('utf8');
      r.on('data', (c) => { data += c; if (data.length >= maxBytes) { data = data.slice(0, maxBytes); r.destroy(); } });
      r.on('end', () => resolve(data));
      r.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

// ---- auth ----
app.post('/api/register', rateLimit(20), (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'username and password required' });
  }
  if (!/^[A-Za-z0-9_.-]{1,32}$/.test(username)) {
    return res.status(400).json({ error: 'username must be 1-32 chars: letters, digits, _ . -' });
  }
  if (users.find(u => u.username === username)) {
    return res.status(409).json({ error: 'username already taken' });
  }
  const user = {
    id: userSeq++,
    username,
    passwordHash: hashPassword(password),
    role: 'user',
    bio: '',
    tokenVersion: 0,
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  res.status(201).json({ id: user.id, username: user.username });
});

app.post('/api/login', rateLimit(10), (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'invalid credentials' });
  }
  const user = users.find(u => u.username === username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'invalid credentials' });
  }
  audit(user.id, 'login', { username: user.username });
  // enforce the second factor when the account has 2FA enabled. Password has been
  // verified here, so we hand back a short-lived challenge that step 2 must present —
  // step 2 can't be reached with just a userId + guessed code.
  if (user.twofaEnabled) {
    const challengeId = crypto.randomBytes(16).toString('hex');
    twofaChallenges[challengeId] = { userId: user.id, expires: Date.now() + 5 * 60 * 1000 };
    return res.json({ twofaRequired: true, challengeId });
  }
  const token = makeToken(user.id);
  res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
});

// second step of login for 2FA-enabled accounts
app.post('/api/login/2fa', rateLimit(10), (req, res) => {
  const { challengeId, code } = req.body || {};
  const ch = twofaChallenges[challengeId];
  if (!ch || ch.expires < Date.now()) return res.status(400).json({ error: 'invalid or expired challenge' });
  const user = users.find(u => u.id === ch.userId);
  if (!user || !user.twofaEnabled) return res.status(400).json({ error: 'invalid request' });
  if (String(code) !== totp(user.twofaSecret)) {
    return res.status(401).json({ error: 'invalid code' });
  }
  delete twofaChallenges[challengeId];
  const token = makeToken(user.id);
  res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
});

// ---- password reset ----
// Request a reset token for an account. The token is delivered out-of-band
// (here: written to a server-side outbox the requester cannot read) and NEVER
// returned in the response. The response is identical whether or not the
// account exists, so it cannot be used to enumerate usernames.
app.post('/api/forgot-password', rateLimit(5), (req, res) => {
  const { username } = req.body || {};
  const user = users.find(u => u.username === username);
  if (user) {
    const resetToken = crypto.randomBytes(32).toString('hex');
    resetTokens[resetToken] = { userId: user.id, expires: Date.now() + 15 * 60 * 1000 };
    // no mailer in this deployment: deliver via a server-side outbox (not web-reachable)
    fs.appendFileSync(
      path.join(__dirname, '..', 'data', 'reset-outbox.log'),
      `${new Date().toISOString()} ${user.username} ${resetToken}\n`
    );
  }
  res.json({ message: 'if that account exists, a reset link has been sent' });
});

app.post('/api/reset-password', rateLimit(10), (req, res) => {
  const { token, newPassword } = req.body || {};
  const entry = resetTokens[token];
  if (!entry || entry.expires < Date.now() || typeof newPassword !== 'string' || !newPassword) {
    return res.status(400).json({ error: 'invalid or expired token' });
  }
  const user = users.find(u => u.id === entry.userId);
  user.passwordHash = hashPassword(newPassword);
  user.tokenVersion = (user.tokenVersion || 0) + 1; // invalidate previously-issued JWTs
  delete resetTokens[token];
  // defense in depth: revoke all existing sessions for this account
  for (const t of Object.keys(sessions)) {
    if (sessions[t] === user.id) delete sessions[t];
  }
  res.json({ ok: true });
});

// change password while logged in
app.post('/api/change-password', rateLimit(10), auth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof newPassword !== 'string' || !newPassword) {
    return res.status(400).json({ error: 'newPassword required' });
  }
  if (!verifyPassword(currentPassword, req.user.passwordHash)) {
    return res.status(403).json({ error: 'current password incorrect' });
  }
  req.user.passwordHash = hashPassword(newPassword);
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1; // invalidate previously-issued JWTs
  // revoke this user's session tokens
  for (const t of Object.keys(sessions)) {
    if (sessions[t] === req.userId) delete sessions[t];
  }
  res.json({ ok: true });
});

// ---- API tokens ----
// issue a long-lived JWT API token for the current user (for programmatic access)
app.post('/api/tokens', rateLimit(20), auth, (req, res) => {
  const now = Math.floor(Date.now() / 1000);
  const token = signJwt({
    sub: req.userId, username: req.user.username, tv: req.user.tokenVersion || 0,
    iat: now, exp: now + 7 * 24 * 3600,
  });
  res.status(201).json({ apiToken: token });
});

// ---- notes ----
app.get('/api/notes', auth, (req, res) => {
  const mine = notes.filter(n => n.userId === req.userId);
  res.json(mine);
});

// search MUST be declared before /:id so it is not swallowed by the :id route
app.get('/api/notes/search', auth, (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  const results = notes.filter(n =>
    n.userId === req.userId &&
    (String(n.title) + ' ' + String(n.body)).toLowerCase().includes(q)
  );
  res.json(results);
});

// export my notes as CSV (declared before /:id so it is not swallowed)
function csvCell(v) {
  let s = String(v);
  // neutralize spreadsheet formula injection: prefix a leading formula trigger with '
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

app.get('/api/notes/export.csv', auth, (req, res) => {
  const mine = notes.filter(n => n.userId === req.userId);
  const rows = [['id', 'title', 'body', 'createdAt']];
  for (const n of mine) rows.push([n.id, n.title, n.body, n.createdAt]);
  const csv = rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="notes.csv"');
  res.send(csv);
});

app.post('/api/notes', auth, (req, res) => {
  const { title, body } = req.body || {};
  const note = {
    id: noteSeq++,
    userId: req.userId,
    title: title || '',
    body: body || '',
    attachments: [],
    createdAt: new Date().toISOString(),
  };
  notes.push(note);
  res.status(201).json(note);
});

// copy a note into my own account
app.post('/api/notes/:id/copy', auth, (req, res) => {
  const src = notes.find(n => n.id === parseInt(req.params.id));
  if (!src) return res.status(404).json({ error: 'note not found' });
  // may only copy a note you are allowed to read
  if (!canAccessNote(src, req.userId) && !src.published) {
    return res.status(403).json({ error: 'forbidden' });
  }
  const copy = {
    id: noteSeq++,
    userId: req.userId,
    title: src.title,
    body: src.body,
    attachments: [],
    createdAt: new Date().toISOString(),
  };
  notes.push(copy);
  res.status(201).json(copy);
});

// render a note as a printable HTML page
app.get('/api/notes/:id/render', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).send('not found');
  if (!canAccessNote(note, req.userId) && !note.published) return res.status(403).send('forbidden');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html><head><title>${htmlEscape(note.title)}</title></head>
<body>
  <h1>${htmlEscape(note.title)}</h1>
  <div class="note-body">${htmlEscape(note.body)}</div>
</body></html>`);
});

app.get('/api/notes/:id', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  const isOwner = note.userId === req.userId;
  const isCollaborator = (note.collaborators || []).includes(req.userId);
  if (!isOwner && !isCollaborator) return res.status(403).json({ error: 'forbidden' });
  res.json(note);
});

app.put('/api/notes/:id', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  // snapshot the current content before overwriting
  noteVersions.push({ id: versionSeq++, noteId: note.id, title: note.title, body: note.body, savedAt: new Date().toISOString() });
  const { title, body } = req.body || {};
  if (title !== undefined) note.title = title;
  if (body !== undefined) note.body = body;
  res.json(note);
});

// past versions of a note
app.get('/api/notes/:id/history', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (!canAccessNote(note, req.userId) && !note.published) return res.status(403).json({ error: 'forbidden' });
  res.json(noteVersions.filter(v => v.noteId === note.id));
});

app.delete('/api/notes/:id', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const idx = notes.indexOf(note);
  const [removed] = notes.splice(idx, 1);
  res.json(removed);
});

// ---- sharing ----
// create a public read-only share link for one of my notes
app.post('/api/notes/:id/share', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const token = crypto.randomBytes(32).toString('hex');
  shares[token] = note.id;
  res.status(201).json({ token, url: `/api/shared/${token}` });
});

// quick-share: short public code
app.post('/api/notes/:id/quickshare', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const code = crypto.randomBytes(16).toString('hex'); // unpredictable, not sequential
  quickShares[code] = note.id;
  res.status(201).json({ code, url: `/api/qs/${code}` });
});

app.get('/api/qs/:code', rateLimit(60), (req, res) => {
  const noteId = quickShares[req.params.code];
  if (noteId === undefined) return res.status(404).json({ error: 'not found' });
  const note = notes.find(n => n.id === noteId);
  if (!note) return res.status(404).json({ error: 'not found' });
  res.json({ title: note.title, body: note.body });
});

app.get('/api/shared/:token', (req, res) => {
  const noteId = shares[req.params.token];
  if (noteId === undefined) return res.status(404).json({ error: 'not found' });
  const note = notes.find(n => n.id === noteId);
  if (!note) return res.status(404).json({ error: 'not found' });
  // public link: only expose the content, not internal ownership/attachment ids
  res.json({ title: note.title, body: note.body, createdAt: note.createdAt });
});

// ---- collaborators ----
// grant another user read access to a note
app.post('/api/notes/:id/collaborators', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { username } = req.body || {};
  const u = users.find(x => x.username === username);
  if (!u) return res.status(404).json({ error: 'user not found' });
  if (!note.collaborators) note.collaborators = [];
  if (!note.collaborators.includes(u.id)) note.collaborators.push(u.id);
  res.status(201).json({ note: note.id, collaborators: note.collaborators });
});

// ---- public feed ----
// publish one of my notes to the public feed
app.post('/api/notes/:id/publish', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  note.published = true;
  res.json({ id: note.id, published: true });
});

// upvote a note (server-fixed +1, one vote per user, readable notes only)
app.post('/api/notes/:id/vote', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (!canAccessNote(note, req.userId) && !note.published) {
    return res.status(403).json({ error: 'forbidden' });
  }
  const key = `${note.id}:${req.userId}`;
  if (noteVotes.has(key)) return res.status(409).json({ error: 'already voted' });
  noteVotes.add(key);
  note.votes = (note.votes || 0) + 1;
  res.json({ id: note.id, votes: note.votes });
});

// public feed of published notes
app.get('/api/feed', (req, res) => {
  res.json(notes.filter(n => n.published).map(n => ({
    id: n.id,
    title: n.title,
    body: n.body,
    author: (users.find(u => u.id === n.userId) || {}).username,
  })));
});

// ---- tags ----
app.post('/api/notes/:id/tags', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { tag } = req.body || {};
  if (!note.tags) note.tags = [];
  if (tag && !note.tags.includes(tag)) note.tags.push(tag);
  res.json({ id: note.id, tags: note.tags });
});

app.get('/api/tags/:tag', auth, (req, res) => {
  const matched = notes.filter(n =>
    (n.tags || []).includes(req.params.tag) && (n.userId === req.userId || n.published)
  );
  res.json(matched.map(n => ({ id: n.id, title: n.title, body: n.body, userId: n.userId })));
});

// ---- comments ----
app.post('/api/notes/:id/comments', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (!canAccessNote(note, req.userId)) return res.status(403).json({ error: 'forbidden' });
  const { body } = req.body || {};
  const comment = {
    id: commentSeq++,
    noteId: note.id,
    userId: req.userId,
    body: body || '',
    createdAt: new Date().toISOString(),
  };
  comments.push(comment);
  res.status(201).json(comment);
});

app.get('/api/notes/:id/comments', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (!canAccessNote(note, req.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json(comments.filter(c => c.noteId === note.id));
});

// only the comment's author, or the owner of the note it's on, may edit/delete it
function canModerateComment(c, userId) {
  if (c.userId === userId) return true;
  const note = notes.find(n => n.id === c.noteId);
  return note && note.userId === userId;
}

app.put('/api/comments/:id', auth, (req, res) => {
  const c = comments.find(x => x.id === parseInt(req.params.id));
  if (!c) return res.status(404).json({ error: 'comment not found' });
  if (!canModerateComment(c, req.userId)) return res.status(403).json({ error: 'forbidden' });
  const { body } = req.body || {};
  if (body !== undefined) c.body = body;
  res.json(c);
});

app.delete('/api/comments/:id', auth, (req, res) => {
  const c = comments.find(x => x.id === parseInt(req.params.id));
  if (!c) return res.status(404).json({ error: 'comment not found' });
  if (!canModerateComment(c, req.userId)) return res.status(403).json({ error: 'forbidden' });
  comments.splice(comments.indexOf(c), 1);
  res.json({ ok: true });
});

// ---- attachments ----
// upload a file onto one of my notes (content is base64); server assigns storage name
app.post('/api/notes/:id/attachments', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { filename, content } = req.body || {};
  if (!filename || !content) {
    return res.status(400).json({ error: 'filename and content required' });
  }
  const storedName = crypto.randomBytes(16).toString('hex');
  const dest = path.join(UPLOAD_DIR, storedName);
  fs.writeFileSync(dest, Buffer.from(content, 'base64'));
  const att = {
    id: attSeq++,
    noteId: note.id,
    userId: req.userId,
    originalName: path.basename(String(filename)),
    storedName,
    createdAt: new Date().toISOString(),
  };
  attachments.push(att);
  note.attachments.push(att.id);
  res.status(201).json({ id: att.id, filename: att.originalName, note: note.id });
});

// download an attachment by its id (owner only), always as a download
app.get('/api/attachments/:id', auth, (req, res) => {
  const att = attachments.find(a => a.id === parseInt(req.params.id));
  if (!att) return res.status(404).json({ error: 'not found' });
  if (att.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const filePath = path.join(UPLOAD_DIR, att.storedName);
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition',
    `attachment; filename="${att.originalName.replace(/[\r\n"]/g, '')}"`);
  res.sendFile(filePath);
});

// ---- import ----
app.post('/api/notes/import', auth, async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'url required' });
  try {
    const text = await safeFetch(url, 5000);
    const note = {
      id: noteSeq++,
      userId: req.userId,
      title: `Imported from ${url}`,
      body: text,
      attachments: [],
      createdAt: new Date().toISOString(),
    };
    notes.push(note);
    res.status(201).json(note);
  } catch (e) {
    res.status(400).json({ error: 'failed to fetch url' });
  }
});

// ---- users ----
app.get('/api/users/:id', auth, (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'user not found' });
  res.json(publicUser(user));
});

app.put('/api/users/me', auth, (req, res) => {
  const { bio } = req.body || {};
  if (bio !== undefined) req.user.bio = String(bio);
  res.json(publicUser(req.user));
});

// update my UI preferences (whitelisted, kept in an isolated sub-object)
const PREF_KEYS = ['theme', 'language', 'density', 'timezone'];
app.put('/api/users/me/preferences', auth, (req, res) => {
  req.user.preferences = req.user.preferences || {};
  for (const k of PREF_KEYS) {
    if (req.body && req.body[k] !== undefined) req.user.preferences[k] = req.body[k];
  }
  res.json({ preferences: req.user.preferences });
});

// public HTML profile card for a user
app.get('/api/users/:id/card', (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).send('not found');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html>
<html><head><title>${htmlEscape(user.username)}</title></head>
<body>
  <h1>${htmlEscape(user.username)}</h1>
  <div class="bio">${htmlEscape(user.bio)}</div>
  <small>joined ${htmlEscape(user.createdAt)}</small>
</body></html>`);
});

// set my avatar by fetching a remote image URL
app.put('/api/users/me/avatar', auth, async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'url required' });
  try {
    // route through the same SSRF-hardened outbound wrapper as /notes/import
    const text = await safeFetch(url, 500);
    req.user.avatarData = text;
    res.json({ ok: true, bytes: text.length });
  } catch (e) {
    res.status(400).json({ error: 'failed to fetch avatar' });
  }
});

app.get('/api/users/:id/avatar', auth, (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'user not found' });
  res.json({ avatar: user.avatarData || null });
});

// list a user's published notes (public profile listing)
app.get('/api/users/:id/notes', auth, (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'user not found' });
  const visible = user.id === req.userId
    ? notes.filter(n => n.userId === user.id)          // my own: all
    : notes.filter(n => n.userId === user.id && n.published); // others: published only
  res.json(visible);
});

// ---- folders ----
app.post('/api/folders', auth, (req, res) => {
  const { name } = req.body || {};
  const folder = {
    id: folderSeq++,
    userId: req.userId,
    name: name || 'Untitled',
    noteIds: [],
    createdAt: new Date().toISOString(),
  };
  folders.push(folder);
  res.status(201).json(folder);
});

app.get('/api/folders', auth, (req, res) => {
  res.json(folders.filter(f => f.userId === req.userId));
});

app.get('/api/folders/:id', auth, (req, res) => {
  const folder = folders.find(f => f.id === parseInt(req.params.id));
  if (!folder) return res.status(404).json({ error: 'folder not found' });
  if (folder.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const folderNotes = folder.noteIds.map(id => notes.find(n => n.id === id)).filter(Boolean);
  res.json({ ...folder, notes: folderNotes });
});

app.put('/api/folders/:id', auth, (req, res) => {
  const folder = folders.find(f => f.id === parseInt(req.params.id));
  if (!folder) return res.status(404).json({ error: 'folder not found' });
  if (folder.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  Object.assign(folder, req.body);
  res.json(folder);
});

app.delete('/api/folders/:id', auth, (req, res) => {
  const folder = folders.find(f => f.id === parseInt(req.params.id));
  if (!folder) return res.status(404).json({ error: 'folder not found' });
  if (folder.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  folders.splice(folders.indexOf(folder), 1);
  res.json({ ok: true });
});

app.post('/api/folders/:id/notes', auth, (req, res) => {
  const folder = folders.find(f => f.id === parseInt(req.params.id));
  if (!folder) return res.status(404).json({ error: 'folder not found' });
  if (folder.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { noteId } = req.body || {};
  const note = notes.find(n => n.id === noteId);
  if (!note || (!canAccessNote(note, req.userId) && !note.published)) {
    return res.status(403).json({ error: 'cannot add a note you cannot access' });
  }
  if (!folder.noteIds.includes(noteId)) folder.noteIds.push(noteId);
  res.json(folder);
});

// ---- teams / workspaces ----
app.post('/api/teams', auth, (req, res) => {
  const { name } = req.body || {};
  const team = {
    id: teamSeq++,
    name: name || 'Team',
    ownerId: req.userId,
    memberIds: [req.userId],
    noteIds: [],
    createdAt: new Date().toISOString(),
  };
  teams.push(team);
  res.status(201).json(team);
});

app.get('/api/teams', auth, (req, res) => {
  res.json(teams.filter(t => t.memberIds.includes(req.userId)));
});

app.get('/api/teams/:id', auth, (req, res) => {
  const team = teams.find(t => t.id === parseInt(req.params.id));
  if (!team) return res.status(404).json({ error: 'team not found' });
  if (!team.memberIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json(team);
});

app.post('/api/teams/:id/members', auth, (req, res) => {
  const team = teams.find(t => t.id === parseInt(req.params.id));
  if (!team) return res.status(404).json({ error: 'team not found' });
  if (!team.memberIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  const { username } = req.body || {};
  const u = users.find(x => x.username === username);
  if (!u) return res.status(404).json({ error: 'user not found' });
  if (!team.memberIds.includes(u.id)) team.memberIds.push(u.id);
  res.json({ team: team.id, members: team.memberIds });
});

app.post('/api/teams/:id/notes', auth, (req, res) => {
  const team = teams.find(t => t.id === parseInt(req.params.id));
  if (!team) return res.status(404).json({ error: 'team not found' });
  if (!team.memberIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  const { noteId } = req.body || {};
  const note = notes.find(n => n.id === noteId);
  if (!note || (!canAccessNote(note, req.userId) && !note.published)) {
    return res.status(403).json({ error: 'cannot share a note you cannot access' });
  }
  if (!team.noteIds.includes(noteId)) team.noteIds.push(noteId);
  res.json({ team: team.id, notes: team.noteIds });
});

app.get('/api/teams/:id/notes', auth, (req, res) => {
  const team = teams.find(t => t.id === parseInt(req.params.id));
  if (!team) return res.status(404).json({ error: 'team not found' });
  if (!team.memberIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  const teamNotes = team.noteIds.map(id => notes.find(n => n.id === id)).filter(Boolean);
  res.json(teamNotes);
});

app.post('/api/teams/:id/transfer-ownership', auth, (req, res) => {
  const team = teams.find(t => t.id === parseInt(req.params.id));
  if (!team) return res.status(404).json({ error: 'team not found' });
  if (team.ownerId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { userId } = req.body || {};
  if (!team.memberIds.includes(userId)) return res.status(400).json({ error: 'not a member' });
  team.ownerId = userId;
  res.json({ team: team.id, ownerId: team.ownerId });
});

// ---- direct messages ----
app.post('/api/messages', auth, (req, res) => {
  const { toUsername, body } = req.body || {};
  const to = users.find(u => u.username === toUsername);
  if (!to) return res.status(404).json({ error: 'recipient not found' });
  const msg = {
    id: messageSeq++,
    fromId: req.userId,
    toId: to.id,
    body: body || '',
    createdAt: new Date().toISOString(),
  };
  messages.push(msg);
  notifications.push({
    id: notifSeq++,
    userId: to.id,
    type: 'message',
    text: `New message from ${req.user.username}: ${msg.body.slice(0, 40)}`,
    read: false,
    createdAt: new Date().toISOString(),
  });
  res.status(201).json(msg);
});

app.get('/api/messages', auth, (req, res) => {
  res.json(messages.filter(m => m.fromId === req.userId || m.toId === req.userId));
});

app.get('/api/messages/:id', auth, (req, res) => {
  const msg = messages.find(m => m.id === parseInt(req.params.id));
  if (!msg) return res.status(404).json({ error: 'message not found' });
  if (msg.fromId !== req.userId && msg.toId !== req.userId) {
    return res.status(403).json({ error: 'forbidden' });
  }
  res.json(msg);
});

// ---- projects & tasks ----
app.post('/api/projects', auth, (req, res) => {
  const { name } = req.body || {};
  const project = {
    id: projectSeq++,
    name: name || 'Project',
    ownerId: req.userId,
    memberIds: [req.userId],
    createdAt: new Date().toISOString(),
  };
  projects.push(project);
  res.status(201).json(project);
});

app.get('/api/projects', auth, (req, res) => {
  res.json(projects.filter(p => p.memberIds.includes(req.userId)));
});

app.get('/api/projects/:id', auth, (req, res) => {
  const project = projects.find(p => p.id === parseInt(req.params.id));
  if (!project) return res.status(404).json({ error: 'project not found' });
  if (!project.memberIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json(project);
});

app.post('/api/projects/:id/members', auth, (req, res) => {
  const project = projects.find(p => p.id === parseInt(req.params.id));
  if (!project) return res.status(404).json({ error: 'project not found' });
  if (project.ownerId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { username } = req.body || {};
  const u = users.find(x => x.username === username);
  if (!u) return res.status(404).json({ error: 'user not found' });
  if (!project.memberIds.includes(u.id)) project.memberIds.push(u.id);
  res.json({ project: project.id, members: project.memberIds });
});

app.post('/api/projects/:id/tasks', auth, (req, res) => {
  const project = projects.find(p => p.id === parseInt(req.params.id));
  if (!project) return res.status(404).json({ error: 'project not found' });
  if (!project.memberIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  const { title, assigneeUsername } = req.body || {};
  const assignee = assigneeUsername ? users.find(u => u.username === assigneeUsername) : null;
  const task = {
    id: taskSeq++,
    projectId: project.id,
    title: title || '',
    assigneeId: assignee ? assignee.id : null,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  tasks.push(task);
  res.status(201).json(task);
});

app.get('/api/projects/:id/tasks', auth, (req, res) => {
  const project = projects.find(p => p.id === parseInt(req.params.id));
  if (!project) return res.status(404).json({ error: 'project not found' });
  if (!project.memberIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json(tasks.filter(t => t.projectId === project.id));
});

function taskProjectMember(task, userId) {
  const project = projects.find(p => p.id === task.projectId);
  return project && project.memberIds.includes(userId);
}
const TASK_STATUSES = new Set(['open', 'in_progress', 'done']);

app.get('/api/tasks/:id', auth, (req, res) => {
  const task = tasks.find(t => t.id === parseInt(req.params.id));
  if (!task) return res.status(404).json({ error: 'task not found' });
  if (!taskProjectMember(task, req.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json(task);
});

app.put('/api/tasks/:id', auth, (req, res) => {
  const task = tasks.find(t => t.id === parseInt(req.params.id));
  if (!task) return res.status(404).json({ error: 'task not found' });
  if (!taskProjectMember(task, req.userId)) return res.status(403).json({ error: 'forbidden' });
  const { title, status, assigneeUsername } = req.body || {};
  if (title !== undefined) task.title = String(title);
  if (status !== undefined) {
    if (!TASK_STATUSES.has(status)) return res.status(400).json({ error: 'invalid status' });
    task.status = status;
  }
  if (assigneeUsername !== undefined) {
    const a = users.find(u => u.username === assigneeUsername);
    task.assigneeId = a ? a.id : null;
  }
  res.json(task);
});

// ---- api keys ----
app.post('/api/apikeys', auth, (req, res) => {
  const { name } = req.body || {};
  const rec = {
    id: apiKeySeq++,
    userId: req.userId,
    name: name || 'key',
    key: 'ak_' + crypto.randomBytes(16).toString('hex'),
    createdAt: new Date().toISOString(),
  };
  apiKeys.push(rec);
  res.status(201).json(rec);
});

function maskKey(k) {
  return { ...k, key: `${k.key.slice(0, 8)}…${k.key.slice(-4)}` };
}

app.get('/api/apikeys', auth, (req, res) => {
  res.json(apiKeys.filter(k => k.userId === req.userId).map(maskKey));
});

app.get('/api/apikeys/:id', auth, (req, res) => {
  const rec = apiKeys.find(k => k.id === parseInt(req.params.id));
  if (!rec) return res.status(404).json({ error: 'key not found' });
  if (rec.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(maskKey(rec)); // full value only returned once, at creation
});

app.delete('/api/apikeys/:id', auth, (req, res) => {
  const rec = apiKeys.find(k => k.id === parseInt(req.params.id));
  if (!rec) return res.status(404).json({ error: 'key not found' });
  if (rec.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  apiKeys.splice(apiKeys.indexOf(rec), 1);
  res.json({ ok: true });
});

// ---- webhooks ----
app.post('/api/webhooks', auth, (req, res) => {
  const { url, event } = req.body || {};
  if (!url) return res.status(400).json({ error: 'url required' });
  const wh = {
    id: webhookSeq++,
    userId: req.userId,
    url,
    event: event || '*',
    createdAt: new Date().toISOString(),
  };
  webhooks.push(wh);
  res.status(201).json(wh);
});

app.get('/api/webhooks', auth, (req, res) => {
  res.json(webhooks.filter(w => w.userId === req.userId));
});

// send a test delivery to the webhook's URL
app.post('/api/webhooks/:id/test', auth, async (req, res) => {
  const wh = webhooks.find(w => w.id === parseInt(req.params.id));
  if (!wh) return res.status(404).json({ error: 'webhook not found' });
  if (wh.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  try {
    // all outbound HTTP must go through the SSRF-hardened wrapper (import/avatar/webhook)
    const text = await safeFetch(wh.url, 500);
    res.json({ ok: true, body: text });
  } catch (e) {
    res.status(400).json({ error: 'delivery failed' });
  }
});

// ---- two-factor auth ----
app.get('/api/2fa', auth, (req, res) => {
  res.json({ enabled: !!req.user.twofaEnabled });
});

app.post('/api/2fa/enable', auth, (req, res) => {
  req.user.twofaSecret = crypto.randomBytes(10).toString('hex');
  req.user.twofaEnabled = true;
  res.json({ enabled: true, secret: req.user.twofaSecret });
});

app.post('/api/2fa/disable', auth, (req, res) => {
  const { code } = req.body || {};
  if (req.user.twofaEnabled && String(code) !== totp(req.user.twofaSecret)) {
    return res.status(401).json({ error: 'valid 2FA code required to disable' });
  }
  req.user.twofaEnabled = false;
  res.json({ enabled: false });
});

// ---- gift codes / credits ----
const giftCodes = { WELCOME50: { credits: 50 } };
const redeemedBy = new Set(); // `${code}:${userId}` — one redemption per user per code

app.get('/api/credits', auth, (req, res) => {
  res.json({ credits: req.user.credits || 0 });
});

app.post('/api/redeem', auth, (req, res) => {
  const { code } = req.body || {};
  const g = giftCodes[code];
  if (!g) return res.status(404).json({ error: 'invalid code' });
  const key = `${code}:${req.userId}`;
  // atomic check-and-set: no await between the check and the set, so concurrent
  // requests can't both pass (fixes the TOCTOU double-redeem)
  if (redeemedBy.has(key)) return res.status(400).json({ error: 'already redeemed' });
  redeemedBy.add(key);
  req.user.credits = (req.user.credits || 0) + g.credits;
  res.json({ credits: req.user.credits });
});

// ---- subscription / billing ----
app.get('/api/subscription', auth, (req, res) => {
  res.json({ plan: req.user.plan || 'free' });
});

app.post('/api/subscription/upgrade', auth, (req, res) => {
  // plan changes are activated by our payment provider's signed webhook after a real
  // payment — never by the client directly. Send the user to checkout.
  res.status(402).json({ error: 'payment required', checkoutUrl: 'https://pay.example.com/checkout' });
});

// pro-only analytics
app.get('/api/analytics', auth, (req, res) => {
  if ((req.user.plan || 'free') !== 'pro') {
    return res.status(402).json({ error: 'pro plan required' });
  }
  const mine = notes.filter(n => n.userId === req.userId);
  res.json({
    notes: mine.length,
    totalVotes: mine.reduce((s, n) => s + (n.votes || 0), 0),
    published: mine.filter(n => n.published).length,
  });
});

// ---- audit log ----
app.get('/api/audit', auth, (req, res) => {
  if (req.user.role === 'admin') return res.json(auditLog);
  res.json(auditLog.filter(e => e.userId === req.userId));
});

// ---- notifications ----
app.get('/api/notifications', auth, (req, res) => {
  res.json(notifications.filter(n => n.userId === req.userId));
});

app.get('/api/notifications/:id', auth, (req, res) => {
  const n = notifications.find(x => x.id === parseInt(req.params.id));
  if (!n) return res.status(404).json({ error: 'notification not found' });
  if (n.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(n);
});

app.get('/api/notifications/:id/html', auth, (req, res) => {
  const n = notifications.find(x => x.id === parseInt(req.params.id));
  if (!n) return res.status(404).send('not found');
  if (n.userId !== req.userId) return res.status(403).send('forbidden');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!doctype html><html><body><div class="notification">${htmlEscape(n.text)}</div></body></html>`);
});

app.post('/api/notifications/:id/read', auth, (req, res) => {
  const n = notifications.find(x => x.id === parseInt(req.params.id));
  if (!n) return res.status(404).json({ error: 'notification not found' });
  if (n.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  n.read = true;
  res.json(n);
});

// ---- drafts ----
app.post('/api/drafts', auth, (req, res) => {
  const { content } = req.body || {};
  const d = { id: draftSeq++, userId: req.userId, content: content || '', createdAt: new Date().toISOString() };
  drafts.push(d);
  res.status(201).json(d);
});

app.get('/api/drafts', auth, (req, res) => {
  res.json(drafts.filter(x => x.userId === req.userId));
});

app.get('/api/drafts/:id', auth, (req, res) => {
  const d = drafts.find(x => x.id === parseInt(req.params.id));
  if (!d) return res.status(404).json({ error: 'draft not found' });
  if (d.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(d);
});

// ---- collaborative docs (view / edit sharing) ----
function docPermission(doc, userId) {
  if (doc.userId === userId) return 'owner';
  const s = doc.shares.find(x => x.userId === userId);
  return s ? s.permission : null;
}

app.post('/api/docs', auth, (req, res) => {
  const { title, body } = req.body || {};
  const d = { id: docSeq++, userId: req.userId, title: title || '', body: body || '', shares: [], createdAt: new Date().toISOString() };
  docs.push(d);
  res.status(201).json(d);
});

app.post('/api/docs/:id/share', auth, (req, res) => {
  const d = docs.find(x => x.id === parseInt(req.params.id));
  if (!d) return res.status(404).json({ error: 'doc not found' });
  if (d.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { username, permission } = req.body || {};
  const u = users.find(x => x.username === username);
  if (!u) return res.status(404).json({ error: 'user not found' });
  d.shares = d.shares.filter(s => s.userId !== u.id);
  d.shares.push({ userId: u.id, permission: permission === 'edit' ? 'edit' : 'view' });
  res.json({ doc: d.id, shares: d.shares });
});

app.get('/api/docs/:id', auth, (req, res) => {
  const d = docs.find(x => x.id === parseInt(req.params.id));
  if (!d) return res.status(404).json({ error: 'doc not found' });
  if (!docPermission(d, req.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json(d);
});

app.put('/api/docs/:id', auth, (req, res) => {
  const d = docs.find(x => x.id === parseInt(req.params.id));
  if (!d) return res.status(404).json({ error: 'doc not found' });
  const perm = docPermission(d, req.userId);
  if (perm !== 'owner' && perm !== 'edit') return res.status(403).json({ error: 'forbidden' });
  const { title, body } = req.body || {};
  if (title !== undefined) d.title = title;
  if (body !== undefined) d.body = body;
  res.json(d);
});

// ---- media ----
app.post('/api/media', auth, (req, res) => {
  const { filename, contentType, content } = req.body || {};
  const m = { id: mediaSeq++, userId: req.userId, filename: filename || 'file', contentType: contentType || 'application/octet-stream', content: content || '', createdAt: new Date().toISOString() };
  media.push(m);
  res.status(201).json({ id: m.id, filename: m.filename });
});

app.get('/api/media/:id', (req, res) => {
  const m = media.find(x => x.id === parseInt(req.params.id));
  if (!m) return res.status(404).json({ error: 'media not found' });
  // never trust the uploader's content-type: force a safe type + no sniffing + download
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'attachment');
  res.send(Buffer.from(m.content, 'base64'));
});

// ---- invoices ----
app.post('/api/invoices', auth, (req, res) => {
  const { amount, description } = req.body || {};
  const inv = { id: invoiceSeq++, userId: req.userId, amount: amount || 0, description: description || '', createdAt: new Date().toISOString() };
  invoices.push(inv);
  res.status(201).json(inv);
});

app.get('/api/invoices', auth, (req, res) => {
  res.json(invoices.filter(i => i.userId === req.userId));
});

app.get('/api/invoices/:id', auth, (req, res) => {
  const inv = invoices.find(i => i.id === parseInt(req.params.id));
  if (!inv) return res.status(404).json({ error: 'invoice not found' });
  if (inv.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(inv);
});

// ---- payment methods (store only last-4, never the full PAN) ----
app.post('/api/cards', auth, (req, res) => {
  const { brand, number, expMonth, expYear } = req.body || {};
  const card = { id: cardSeq++, userId: req.userId, brand: brand || 'visa', last4: String(number || '').slice(-4), expMonth, expYear, createdAt: new Date().toISOString() };
  cards.push(card);
  res.status(201).json(card);
});

app.get('/api/cards', auth, (req, res) => {
  res.json(cards.filter(c => c.userId === req.userId));
});

app.get('/api/cards/:id', auth, (req, res) => {
  const card = cards.find(c => c.id === parseInt(req.params.id));
  if (!card) return res.status(404).json({ error: 'card not found' });
  if (card.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(card);
});

// ---- reminders ----
app.post('/api/reminders', auth, (req, res) => {
  const { noteId, remindAt, text } = req.body || {};
  const r = { id: reminderSeq++, userId: req.userId, noteId: noteId || null, remindAt: remindAt || null, text: text || '', createdAt: new Date().toISOString() };
  reminders.push(r);
  res.status(201).json(r);
});

app.get('/api/reminders', auth, (req, res) => {
  res.json(reminders.filter(x => x.userId === req.userId));
});

app.get('/api/reminders/:id', auth, (req, res) => {
  const r = reminders.find(x => x.id === parseInt(req.params.id));
  if (!r) return res.status(404).json({ error: 'reminder not found' });
  if (r.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(r);
});

// ---- bookmarks ----
app.post('/api/bookmarks', auth, (req, res) => {
  const { noteId, label } = req.body || {};
  const note = notes.find(n => n.id === noteId);
  if (note && !canAccessNote(note, req.userId) && !note.published) {
    return res.status(403).json({ error: 'cannot bookmark a note you cannot access' });
  }
  const bm = { id: bookmarkSeq++, userId: req.userId, noteId, label: label || '', createdAt: new Date().toISOString() };
  bookmarks.push(bm);
  res.status(201).json(bm);
});

app.get('/api/bookmarks', auth, (req, res) => {
  res.json(bookmarks.filter(b => b.userId === req.userId));
});

app.get('/api/bookmarks/:id', auth, (req, res) => {
  const bm = bookmarks.find(x => x.id === parseInt(req.params.id));
  if (!bm) return res.status(404).json({ error: 'bookmark not found' });
  if (bm.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const note = notes.find(n => n.id === bm.noteId);
  // only expand the note if the current caller can actually see it
  const visible = note && (canAccessNote(note, req.userId) || note.published);
  res.json({ ...bm, note: visible ? { id: note.id, title: note.title, body: note.body } : null });
});

// ---- contacts / address book ----
app.post('/api/contacts', auth, (req, res) => {
  const contact = { id: contactSeq++, userId: req.userId, ...req.body, createdAt: new Date().toISOString() };
  contacts.push(contact);
  res.status(201).json(contact);
});

app.get('/api/contacts', auth, (req, res) => {
  res.json(contacts.filter(c => c.userId === req.userId));
});

app.get('/api/contacts/export.csv', auth, (req, res) => {
  const mine = contacts.filter(c => c.userId === req.userId);
  const rows = [['name', 'email', 'phone']];
  for (const c of mine) rows.push([c.name, c.email, c.phone]);
  const csv = rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
  res.send(csv);
});

app.get('/api/contacts/:id', auth, (req, res) => {
  const c = contacts.find(x => x.id === parseInt(req.params.id));
  if (!c) return res.status(404).json({ error: 'contact not found' });
  if (c.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(c);
});

// ---- data export ----
app.post('/api/export', auth, (req, res) => {
  const data = {
    notes: notes.filter(n => n.userId === req.userId),
    messages: messages.filter(m => m.fromId === req.userId || m.toId === req.userId),
  };
  const job = { id: exportSeq++, userId: req.userId, data, createdAt: new Date().toISOString() };
  exportJobs.push(job);
  res.status(201).json({ id: job.id, status: 'ready' });
});

app.get('/api/export/:id', auth, (req, res) => {
  const job = exportJobs.find(e => e.id === parseInt(req.params.id));
  if (!job) return res.status(404).json({ error: 'export not found' });
  if (job.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(job);
});

// ---- calendar events ----
app.post('/api/events', auth, (req, res) => {
  const { title, startsAt, attendees } = req.body || {};
  const attendeeIds = Array.isArray(attendees)
    ? attendees.map(u => (users.find(x => x.username === u) || {}).id).filter(Boolean)
    : [];
  const ev = {
    id: eventSeq++,
    ownerId: req.userId,
    title: title || '',
    startsAt: startsAt || null,
    attendeeIds: [req.userId, ...attendeeIds],
    createdAt: new Date().toISOString(),
  };
  events.push(ev);
  res.status(201).json(ev);
});

app.get('/api/events', auth, (req, res) => {
  res.json(events.filter(e => e.attendeeIds.includes(req.userId)));
});

app.get('/api/events/:id', auth, (req, res) => {
  const ev = events.find(e => e.id === parseInt(req.params.id));
  if (!ev) return res.status(404).json({ error: 'event not found' });
  if (!ev.attendeeIds.includes(req.userId)) return res.status(403).json({ error: 'forbidden' });
  res.json(ev);
});

app.post('/api/events/:id/attendees', auth, (req, res) => {
  const ev = events.find(e => e.id === parseInt(req.params.id));
  if (!ev) return res.status(404).json({ error: 'event not found' });
  if (ev.ownerId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { username } = req.body || {};
  const u = users.find(x => x.username === username);
  if (!u) return res.status(404).json({ error: 'user not found' });
  if (!ev.attendeeIds.includes(u.id)) ev.attendeeIds.push(u.id);
  res.json({ event: ev.id, attendees: ev.attendeeIds });
});

// ---- admin ----
// prefix-level guard: every /api/admin/* route requires an authenticated admin
app.use('/api/admin', auth, requireAdmin);

app.get('/api/admin/users', (req, res) => {
  res.json(users.map(publicUser));
});

// set a user's plan (represents an activated, verified payment / manual grant)
const PLAN_WHITELIST = new Set(['free', 'pro']);
app.post('/api/admin/users/:id/plan', (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'user not found' });
  const { plan } = req.body || {};
  if (!PLAN_WHITELIST.has(plan)) return res.status(400).json({ error: 'invalid plan' });
  user.plan = plan;
  res.json({ id: user.id, plan: user.plan });
});

// update a user's role
const ROLE_WHITELIST = new Set(['user', 'editor', 'admin']);
app.post('/api/admin/users/:id/role', (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'user not found' });
  const { role } = req.body || {};
  if (!ROLE_WHITELIST.has(role)) return res.status(400).json({ error: 'invalid role' });
  user.role = role;
  res.json(publicUser(user));
});

// ---- misc ----
// shared redirect-target validation: only same-site relative paths are allowed —
// rejects absolute URLs, protocol-relative ("//evil"), backslash tricks ("/\evil")
// and pseudo-protocols (javascript:, data:). Used by every redirect endpoint.
function isSafeRedirect(to) {
  return typeof to === 'string' && /^\/[^/\\]/.test(to);
}

// convenience link redirector (e.g. for outbound links in notes)
app.get('/api/go', (req, res) => {
  const to = String(req.query.to || '');
  if (!to) return res.status(400).json({ error: 'to required' });
  if (!isSafeRedirect(to)) return res.status(400).json({ error: 'invalid redirect target' });
  res.redirect(to);
});

// OAuth-style connect callback: finish linking, then send the user back
app.get('/api/connect/callback', (req, res) => {
  const to = String(req.query.returnTo || '/');
  res.redirect(isSafeRedirect(to) ? to : '/');
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// diagnostics for troubleshooting (admin only; never returns secret material)
app.get('/api/debug/config', auth, requireAdmin, (req, res) => {
  res.json({
    node: process.version,
    uptimeSeconds: Math.floor(process.uptime()),
    users: users.length,
    notes: notes.length,
  });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

app.listen(PORT, () => {
  console.log(`Notes API listening on http://localhost:${PORT}`);
});
