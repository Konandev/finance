const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'budget.db'));
db.pragma('journal_mode = WAL');

// Table expenses (avec user_id directement, pour les nouvelles installations)
db.exec(`
  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    amount INTEGER NOT NULL,
    category TEXT NOT NULL,
    date TEXT NOT NULL,
    note TEXT DEFAULT ''
  )
`);

// Table users
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    avatar TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Migration : ajouter avatar SI elle n'existe pas déjà
const userColumns = db.prepare('PRAGMA table_info(users)').all();
const hasAvatar = userColumns.some((col) => col.name === 'avatar');
if (!hasAvatar) {
  db.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
  console.log('✅ Colonne avatar ajoutée à la table users');
}

// Migration : ajouter user_id SI elle n'existe pas déjà
const columns = db.prepare("PRAGMA table_info(expenses)").all();
const hasUserId = columns.some((col) => col.name === 'user_id');
if (!hasUserId) {
  db.exec('ALTER TABLE expenses ADD COLUMN user_id INTEGER');
  console.log('✅ Colonne user_id ajoutée à la table expenses');
}

module.exports = db;