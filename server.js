const express = require('express');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Serve static files (front-end) from project root
app.use(express.static(path.join(__dirname)));

// Open (or create) SQLite DB
const db = new sqlite3.Database(path.join(__dirname, 'todos.db'));

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS todos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0
  )`);
});

// Helpers to map DB row to JSON
function mapRow(r) {
  return { id: r.id, text: r.text, done: !!r.done };
}

// REST endpoints
app.get('/api/todos', (req, res) => {
  db.all('SELECT id, text, done FROM todos ORDER BY id DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows.map(mapRow));
  });
});

app.post('/api/todos', (req, res) => {
  const { text } = req.body;
  if (!text || !text.toString().trim()) return res.status(400).json({ error: 'Text required' });
  const stmt = db.prepare('INSERT INTO todos (text, done) VALUES (?, 0)');
  stmt.run(text.toString().trim(), function (err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, text: text.toString().trim(), done: false });
  });
  stmt.finalize();
});

app.put('/api/todos/:id', (req, res) => {
  const id = Number(req.params.id);
  const { text, done } = req.body;
  if (!id) return res.status(400).json({ error: 'Invalid id' });
  const stmt = db.prepare('UPDATE todos SET text = ?, done = ? WHERE id = ?');
  stmt.run(text != null ? text.toString().trim() : '', done ? 1 : 0, id, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ id, text: text != null ? text.toString().trim() : '', done: !!done });
  });
  stmt.finalize();
});

app.delete('/api/todos/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid id' });
  const stmt = db.prepare('DELETE FROM todos WHERE id = ?');
  stmt.run(id, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ success: true });
  });
  stmt.finalize();
});

// Health check
app.get('/health', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
