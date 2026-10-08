const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('./db');

const router = express.Router();

// POST /api/register
router.post('/register', async (req, res) => {
  const username = String(req.body.username || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const errors = [];
  if (username.length < 3) errors.push("Nom d'utilisateur : 3 caractères minimum.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Email invalide.');
  if (password.length < 6) errors.push('Mot de passe : 6 caractères minimum.');
  if (errors.length) return res.status(400).json({ errors });

  try {
    const hash = await bcrypt.hash(password, 10);
    const info = db
      .prepare('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)')
      .run(username, email, hash);

    req.session.userId = info.lastInsertRowid;
    req.session.username = username;
    res.status(201).json({ id: info.lastInsertRowid, username, email });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(400).json({ errors: ['Nom d\'utilisateur ou email déjà utilisé.'] });
    }
    console.error(err);
    res.status(500).json({ errors: ['Erreur serveur.'] });
  }
});

// POST /api/login
router.post('/login', async (req, res) => {
  const identifier = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  const user = db
    .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
    .get(identifier, identifier.toLowerCase());

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ errors: ['Identifiants invalides.'] });
  }

  req.session.userId = user.id;
  req.session.username = user.username;
  res.json({ id: user.id, username: user.username, email: user.email });
});

// POST /api/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

// GET /api/me
router.get('/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ errors: ['Non connecté.'] });
  res.json({ id: req.session.userId, username: req.session.username });
});
// POST /api/change-password
router.post('/change-password', async (req, res) => {
  // Vérifier qu'on est connecté
  if (!req.session.userId) {
    return res.status(401).json({ errors: ['Non authentifié.'] });
  }

  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  const confirmPassword = String(req.body.confirmPassword || '');

  // Validation
  const errors = [];
  if (!currentPassword) errors.push('Mot de passe actuel requis.');
  if (newPassword.length < 6) errors.push('Nouveau mot de passe : 6 caractères minimum.');
  if (newPassword !== confirmPassword) errors.push('Les deux mots de passe ne correspondent pas.');
  if (currentPassword === newPassword) errors.push('Le nouveau mot de passe doit être différent de l\'ancien.');
  if (errors.length) return res.status(400).json({ errors });

  try {
    // Récupérer l'utilisateur
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
    if (!user) {
      return res.status(404).json({ errors: ['Utilisateur introuvable.'] });
    }

    // Vérifier l'ancien mot de passe
    const ok = await bcrypt.compare(currentPassword, user.password_hash);
    if (!ok) {
      return res.status(400).json({ errors: ['Mot de passe actuel incorrect.'] });
    }

    // Hasher et enregistrer le nouveau
    const newHash = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id);

    res.json({ success: true, message: 'Mot de passe modifié avec succès.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ errors: ['Erreur serveur.'] });
  }
});
module.exports = router;