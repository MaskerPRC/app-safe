// Notes API — a small multi-user note-taking backend.
// Round 2: fixed round-1 reports; added attachments, URL import, admin listing.

const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const UPLOAD_DIR = path.join(__dirname, '..', 'data', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---- in-memory data ----
const users = [];      // { id, username, passwordHash, role, bio, createdAt }
const notes = [];      // { id, userId, title, body, attachments, createdAt }
const sessions = {};   // token -> userId

let userSeq = 1;
let noteSeq = 1;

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

// only expose safe, public-facing fields of a user
function publicUser(u) {
  return { id: u.id, username: u.username, bio: u.bio, createdAt: u.createdAt };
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

// ---- notes ----
app.get('/api/notes', auth, (req, res) => {
  const mine = notes.filter(n => n.userId === req.userId);
  res.json(mine);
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

// ---- attachments ----
// upload a file onto one of my notes (content is base64)
app.post('/api/notes/:id/attachments', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  if (note.userId !== req.userId) return res.status(403).json({ error: 'forbidden' });
  const { filename, content } = req.body || {};
  if (!filename || !content) {
    return res.status(400).json({ error: 'filename and content required' });
  }
  const dest = path.join(UPLOAD_DIR, filename);
  fs.writeFileSync(dest, Buffer.from(content, 'base64'));
  note.attachments.push(filename);
  res.status(201).json({ filename, note: note.id });
});

// serve an uploaded file by name
app.get('/api/files/:name', (req, res) => {
  const filePath = path.join(UPLOAD_DIR, req.params.name);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'not found' });
  res.sendFile(filePath);
});

// ---- import ----
// create a note from the contents of a remote URL
app.post('/api/notes/import', auth, async (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'url required' });
  try {
    const r = await fetch(url);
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

// error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

app.listen(PORT, () => {
  console.log(`Notes API listening on http://localhost:${PORT}`);
});
