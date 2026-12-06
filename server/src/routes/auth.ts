import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db, publicUser, type UserRow } from '../db.js';
import { requireAuth, signToken } from '../auth.js';

const router = Router();

// Freno sencillo contra fuerza bruta: máx. 10 intentos fallidos por IP cada 10 min
const attempts = new Map<string, { n: number; until: number }>();
function tooMany(ip: string) {
  const a = attempts.get(ip);
  return !!a && a.n >= 10 && a.until > Date.now();
}
function fail(ip: string) {
  const a = attempts.get(ip);
  if (!a || a.until < Date.now()) attempts.set(ip, { n: 1, until: Date.now() + 10 * 60_000 });
  else a.n++;
}

router.post('/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (tooMany(ip)) return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });

  const { username, password, remember } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña obligatorios' });
  }
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim()) as UserRow | undefined;
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    fail(ip);
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
  }
  if (!user.active) return res.status(403).json({ error: 'Tu cuenta está desactivada. Habla con tu encargado.' });

  attempts.delete(ip);
  res.json({ token: signToken(user, !!remember), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user!) });
});

router.post('/change-password', requireAuth, (req, res) => {
  const { current, next } = req.body ?? {};
  const user = req.user!;
  if (typeof current !== 'string' || !bcrypt.compareSync(current, user.password_hash)) {
    return res.status(400).json({ error: 'La contraseña actual no es correcta' });
  }
  if (typeof next !== 'string' || next.length < 4) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 4 caracteres' });
  }
  db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(
    bcrypt.hashSync(next, 10),
    user.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRow;
  res.json({ token: signToken(updated, true), user: publicUser(updated) });
});

export default router;
