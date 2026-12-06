import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db, publicUser, type UserRow } from '../db.js';
import { requireAuth, requireBoss, signToken } from '../auth.js';
import { emit, kickUser } from '../events.js';

const router = Router();
router.use(requireAuth, requireBoss);

const USERNAME_RE = /^[a-zA-Z0-9._-]{3,32}$/;

function activeBosses(): number {
  return (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'boss' AND active = 1").get() as { c: number }).c;
}

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY active DESC, role, name COLLATE NOCASE').all() as UserRow[];
  res.json({ users: rows.map(publicUser) });
});

router.post('/', (req, res) => {
  const { username, name, password, role } = req.body ?? {};
  if (typeof username !== 'string' || !USERNAME_RE.test(username.trim())) {
    return res.status(400).json({ error: 'Usuario no válido (3-32 caracteres: letras, números, . _ -)' });
  }
  if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'El nombre es obligatorio' });
  if (typeof password !== 'string' || password.length < 4) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
  }
  if (role !== 'boss' && role !== 'employee') return res.status(400).json({ error: 'Rol no válido' });

  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username.trim());
  if (exists) return res.status(409).json({ error: 'Ese nombre de usuario ya existe' });

  const info = db
    .prepare('INSERT INTO users (username, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(username.trim(), name.trim(), bcrypt.hashSync(password, 10), role, Date.now());
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid) as UserRow;
  emit('users', {}, { bosses: true });
  res.status(201).json({ user: publicUser(user) });
});

router.patch('/:id', (req, res) => {
  const id = Number(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

  const { name, role, active, password, username } = req.body ?? {};
  const isSelf = id === req.user!.id;
  let usernameChanged = false;

  if (username !== undefined && username !== user.username) {
    if (typeof username !== 'string' || !USERNAME_RE.test(username.trim())) {
      return res.status(400).json({ error: 'Usuario no válido (3-32 caracteres: letras, números, . _ -)' });
    }
    const taken = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE AND id != ?').get(username.trim(), id);
    if (taken) return res.status(409).json({ error: 'Ese nombre de usuario ya existe' });
    db.prepare('UPDATE users SET username = ?, token_version = token_version + 1 WHERE id = ?').run(username.trim(), id);
    usernameChanged = true;
    if (!isSelf) kickUser(id);
  }

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'Nombre no válido' });
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name.trim(), id);
  }

  if (role !== undefined && role !== user.role) {
    if (role !== 'boss' && role !== 'employee') return res.status(400).json({ error: 'Rol no válido' });
    if (user.role === 'boss' && user.active && activeBosses() <= 1) {
      return res.status(400).json({ error: 'Debe quedar al menos un jefe activo' });
    }
    db.prepare('UPDATE users SET role = ?, token_version = token_version + 1 WHERE id = ?').run(role, id);
    kickUser(id);
  }

  if (active !== undefined && !!active !== !!user.active) {
    if (!active && isSelf) return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta' });
    if (!active && user.role === 'boss' && activeBosses() <= 1) {
      return res.status(400).json({ error: 'Debe quedar al menos un jefe activo' });
    }
    db.prepare('UPDATE users SET active = ?, token_version = token_version + 1 WHERE id = ?').run(active ? 1 : 0, id);
    if (!active) {
      // Si estaba fichado, se cierra su jornada
      const now = Date.now();
      const open = db.prepare('SELECT id FROM sessions WHERE user_id = ? AND end_at IS NULL').all(id) as { id: number }[];
      for (const s of open) {
        db.prepare('UPDATE pauses SET end_at = ? WHERE session_id = ? AND end_at IS NULL').run(now, s.id);
        db.prepare('UPDATE sessions SET end_at = ?, edited_by = ? WHERE id = ?').run(now, req.user!.id, s.id);
      }
      kickUser(id);
    }
  }

  if (password !== undefined) {
    if (typeof password !== 'string' || password.length < 4) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres' });
    }
    db.prepare('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?').run(
      bcrypt.hashSync(password, 10),
      id
    );
    if (!isSelf) kickUser(id);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow;
  emit('users', {}, { bosses: true });
  emit('clock', { userId: id }, { bosses: true });
  // Si el jefe cambia su propia contraseña, se le devuelve un token nuevo para no echarle
  const token = isSelf && (password !== undefined || usernameChanged) ? signToken(updated, true) : undefined;
  res.json({ user: publicUser(updated), token });
});

export default router;
