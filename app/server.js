// Notes API — a small multi-user note-taking backend.
// Round 1: auth (register/login) + notes CRUD + user profiles.

const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// ---- in-memory data ----
const users = [];      // { id, username, passwordHash, role, bio, createdAt }
const notes = [];      // { id, userId, title, body, createdAt }
const sessions = {};   // token -> userId

let userSeq = 1;
let noteSeq = 1;

// seed an admin account so the app is usable out of the box
users.push({
  id: userSeq++,
  username: 'admin',
  passwordHash: sha256('admin123'),
  role: 'admin',
  bio: 'site administrator',
  createdAt: new Date().toISOString(),
});

function sha256(s) {
  return crypto.createHash('sha256').update(s).digest('hex');
}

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

// ---- auth ----
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'username and password required' });
  }
  if (users.find(u => u.username === username)) {
    return res.status(409).json({ error: 'username already taken' });
  }
  const user = {
    id: userSeq++,
    username,
    passwordHash: sha256(password),
    role: 'user',
    bio: '',
    createdAt: new Date().toISOString(),
  };
  users.push(user);
  res.status(201).json({ id: user.id, username: user.username });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username);
  if (!user || user.passwordHash !== sha256(password)) {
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
  const note = {
    id: noteSeq++,
    userId: req.userId,
    ...req.body,
    createdAt: new Date().toISOString(),
  };
  notes.push(note);
  res.status(201).json(note);
});

app.get('/api/notes/:id', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  res.json(note);
});

app.put('/api/notes/:id', auth, (req, res) => {
  const note = notes.find(n => n.id === parseInt(req.params.id));
  if (!note) return res.status(404).json({ error: 'note not found' });
  Object.assign(note, req.body);
  res.json(note);
});

app.delete('/api/notes/:id', auth, (req, res) => {
  const idx = notes.findIndex(n => n.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'note not found' });
  const [removed] = notes.splice(idx, 1);
  res.json(removed);
});

// ---- users ----
app.get('/api/users/:id', auth, (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) return res.status(404).json({ error: 'user not found' });
  res.json(user);
});

app.put('/api/users/me', auth, (req, res) => {
  Object.assign(req.user, req.body);
  res.json(req.user);
});

// ---- misc ----
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', users: users.length, notes: notes.length });
});

// error handler
app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message, stack: err.stack });
});

app.listen(PORT, () => {
  console.log(`Notes API listening on http://localhost:${PORT}`);
});
