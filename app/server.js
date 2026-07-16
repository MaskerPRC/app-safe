// Notes API — a small multi-user note-taking backend.
// Round 3: fixed round-2 file/SSRF reports; added note search + public share links.

const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const dns = require('dns').promises;
const net = require('net');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const UPLOAD_DIR = path.join(__dirname, '..', 'data', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---- in-memory data ----
const users = [];        // { id, username, passwordHash, role, bio, createdAt }
const notes = [];        // { id, userId, title, body, attachments:[attId], createdAt }
const attachments = [];  // { id, noteId, userId, originalName, storedName, createdAt }
const sessions = {};     // token -> userId
const shares = {};       // shareToken -> noteId
const resetTokens = {};  // resetToken -> userId

let userSeq = 1;
let noteSeq = 1;
let attSeq = 1;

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
  createdAt: new Date().toISOString(),
});

function makeToken(userId) {
  const token = crypto.randomBytes(16).toString('hex');
  sessions[token] = userId;
  return token;
}

function auth(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token = header.replace('Bearer ', '');
  const userId = sessions[token];
  if (!userId) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  req.userId = userId;
  req.user = users.find(u => u.id === userId);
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

async function assertSafeUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('invalid url'); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('protocol not allowed');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost')) throw new Error('host not allowed');
  if (EMBEDDED_PRIVATE_IP.test(host)) throw new Error('host not allowed');
  const resolved = await dns.lookup(u.hostname, { all: true });
  for (const a of resolved) {
    if (isPrivateIp(a.address)) throw new Error('host not allowed');
  }
  return u;
}

// ---- auth ----
app.post('/api/register', (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'username and password required' });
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
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  res.status(201).json({ id: user.id, username: user.username });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'invalid credentials' });
  }
  const user = users.find(u => u.username === username);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'invalid credentials' });
  }
  const token = makeToken(user.id);
  res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
});

// ---- password reset ----
// request a reset token for an account. no mailer is configured in this
// deployment, so the token is returned in the response for the client to use.
app.post('/api/forgot-password', (req, res) => {
  const { username } = req.body || {};
  const user = users.find(u => u.username === username);
  if (!user) return res.status(404).json({ error: 'user not found' });
  const resetToken = crypto.randomBytes(8).toString('hex');
  resetTokens[resetToken] = user.id;
  res.json({ resetToken });
});

app.post('/api/reset-password', (req, res) => {
  const { token, newPassword } = req.body || {};
  const userId = resetTokens[token];
  if (!userId || typeof newPassword !== 'string' || !newPassword) {
    return res.status(400).json({ error: 'invalid token' });
  }
  const user = users.find(u => u.id === userId);
  user.passwordHash = hashPassword(newPassword);
  delete resetTokens[token];
  res.json({ ok: true });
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

app.get('/api/notes/:id', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  res.json(note);
});

app.put('/api/notes/:id', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { title, body } = req.body || {};
  if (title !== undefined) note.title = title;
  if (body !== undefined) note.body = body;
  res.json(note);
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

app.get('/api/shared/:token', (req, res) => {
  const noteId = shares[req.params.token];
  if (noteId === undefined) return res.status(404).json({ error: 'not found' });
  const note = notes.find(n => n.id === noteId);
  if (!note) return res.status(404).json({ error: 'not found' });
  // public link: only expose the content, not internal ownership/attachment ids
  res.json({ title: note.title, body: note.body, createdAt: note.createdAt });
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
    await assertSafeUrl(url);
    const r = await fetch(url, { redirect: 'manual' });
    if (r.status >= 300 && r.status < 400) {
      return res.status(400).json({ error: 'redirects are not allowed' });
    }
    const text = await r.text();
    const note = {
      id: noteSeq++,
      userId: req.userId,
      title: `Imported from ${url}`,
      body: text.slice(0, 5000),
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

// ---- admin ----
app.get('/api/admin/users', auth, requireAdmin, (req, res) => {
  res.json(users.map(publicUser));
});

// ---- misc ----
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

app.listen(PORT, () => {
  console.log(`Notes API listening on http://localhost:${PORT}`);
});
