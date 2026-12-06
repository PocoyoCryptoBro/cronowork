import { Router } from 'express';
import { db, type UserRow } from '../db.js';
import { requireAuth } from '../auth.js';
import { emit } from '../events.js';
import { clockStatus, getActiveSession, getPauses, getShift } from '../services.js';
import { localDate } from '../time.js';

const router = Router();
router.use(requireAuth);

const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 80) : '');

function broadcast(user: UserRow) {
  const status = clockStatus(user);
  emit('clock', { userId: user.id, status }, { userIds: [user.id], bosses: true });
  return status;
}

router.get('/status', (req, res) => {
  res.json(clockStatus(req.user!));
});

router.post('/in', (req, res) => {
  const user = req.user!;
  if (getActiveSession(user.id)) return res.status(409).json({ error: 'Ya tienes una jornada en curso' });
  const now = Date.now();
  const date = localDate(now);
  const shift = getShift(user.id, date);
  const location = clean(req.body?.location) || shift?.location || '';
  const partner = clean(req.body?.partner) || shift?.partner || '';
  db.prepare('INSERT INTO sessions (user_id, date, start_at, location, partner) VALUES (?, ?, ?, ?, ?)').run(
    user.id,
    date,
    now,
    location,
    partner
  );
  res.json(broadcast(user));
});

router.post('/pause', (req, res) => {
  const user = req.user!;
  const s = getActiveSession(user.id);
  if (!s) return res.status(409).json({ error: 'No tienes ninguna jornada en curso' });
  if (getPauses(s.id).some((p) => p.end_at == null)) return res.status(409).json({ error: 'Ya estás en pausa' });
  db.prepare('INSERT INTO pauses (session_id, start_at) VALUES (?, ?)').run(s.id, Date.now());
  res.json(broadcast(user));
});

router.post('/resume', (req, res) => {
  const user = req.user!;
  const s = getActiveSession(user.id);
  if (!s) return res.status(409).json({ error: 'No tienes ninguna jornada en curso' });
  const r = db.prepare('UPDATE pauses SET end_at = ? WHERE session_id = ? AND end_at IS NULL').run(Date.now(), s.id);
  if (r.changes === 0) return res.status(409).json({ error: 'No estás en pausa' });
  res.json(broadcast(user));
});

router.post('/out', (req, res) => {
  const user = req.user!;
  const s = getActiveSession(user.id);
  if (!s) return res.status(409).json({ error: 'No tienes ninguna jornada en curso' });
  const now = Date.now();
  db.transaction(() => {
    db.prepare('UPDATE pauses SET end_at = ? WHERE session_id = ? AND end_at IS NULL').run(now, s.id);
    db.prepare('UPDATE sessions SET end_at = ? WHERE id = ?').run(now, s.id);
  })();
  res.json(broadcast(user));
});

export default router;
