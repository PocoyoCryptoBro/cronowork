import { Router } from 'express';
import { db, serializeShift, type ShiftRow } from '../db.js';
import { requireAuth, requireBoss } from '../auth.js';
import { emit } from '../events.js';
import { isDate, validSegments, type Segment } from '../time.js';

const router = Router();
router.use(requireAuth);

const clean = (v: unknown, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function userExists(id: number) {
  return !!db.prepare('SELECT id FROM users WHERE id = ?').get(id);
}

/** Turnos de un usuario en un rango. El empleado solo puede ver los suyos. */
router.get('/', (req, res) => {
  const me = req.user!;
  const userId = me.role === 'boss' && req.query.userId ? Number(req.query.userId) : me.id;
  const { from, to } = req.query;
  if (!isDate(from) || !isDate(to)) return res.status(400).json({ error: 'Rango de fechas no válido' });
  const rows = db
    .prepare('SELECT * FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date')
    .all(userId, from, to) as ShiftRow[];
  res.json({ shifts: rows.map(serializeShift) });
});

/** Turnos propios modificados desde un instante (para avisar al abrir la app) */
router.get('/changes', (req, res) => {
  const since = Number(req.query.since) || 0;
  const rows = db
    .prepare('SELECT * FROM shifts WHERE user_id = ? AND updated_at > ? AND updated_by IS NOT ? ORDER BY date')
    .all(req.user!.id, since, req.user!.id) as ShiftRow[];
  res.json({ shifts: rows.map(serializeShift), serverNow: Date.now() });
});

interface ShiftInput {
  date: string;
  segments: Segment[];
  location?: string;
  partner?: string;
  notes?: string;
}

const upsertStmt = db.prepare(`
  INSERT INTO shifts (user_id, date, segments, location, partner, notes, updated_at, updated_by)
  VALUES (@user_id, @date, @segments, @location, @partner, @notes, @updated_at, @updated_by)
  ON CONFLICT(user_id, date) DO UPDATE SET
    segments = excluded.segments,
    location = excluded.location,
    partner = excluded.partner,
    notes = excluded.notes,
    updated_at = excluded.updated_at,
    updated_by = excluded.updated_by
`);

function upsert(userId: number, input: ShiftInput, bossId: number): ShiftRow {
  upsertStmt.run({
    user_id: userId,
    date: input.date,
    segments: JSON.stringify(input.segments.map((s) => ({ start: s.start, end: s.end }))),
    location: clean(input.location),
    partner: clean(input.partner),
    notes: clean(input.notes, 300),
    updated_at: Date.now(),
    updated_by: bossId,
  });
  return db.prepare('SELECT * FROM shifts WHERE user_id = ? AND date = ?').get(userId, input.date) as ShiftRow;
}

/** Crear o editar el turno de un día */
router.put('/', requireBoss, (req, res) => {
  const { userId, date, segments, location, partner, notes } = req.body ?? {};
  const uid = Number(userId);
  if (!uid || !userExists(uid)) return res.status(400).json({ error: 'Empleado no válido' });
  if (!isDate(date)) return res.status(400).json({ error: 'Fecha no válida' });
  if (!validSegments(segments)) return res.status(400).json({ error: 'Tramos horarios no válidos (HH:MM)' });

  const row = upsert(uid, { date, segments, location, partner, notes }, req.user!.id);
  const shift = serializeShift(row);
  emit('shift', { action: 'upsert', shift }, { userIds: [uid], bosses: true });
  res.json({ shift });
});

router.delete('/:id', requireBoss, (req, res) => {
  const row = db.prepare('SELECT * FROM shifts WHERE id = ?').get(Number(req.params.id)) as ShiftRow | undefined;
  if (!row) return res.status(404).json({ error: 'Turno no encontrado' });
  db.prepare('DELETE FROM shifts WHERE id = ?').run(row.id);
  emit('shift', { action: 'delete', shift: serializeShift(row) }, { userIds: [row.user_id], bosses: true });
  res.json({ ok: true });
});

/**
 * Importación masiva (desde "Pegar horario").
 * items: [{ date, segments, location, partner }]  -> segments = [] o null marca día libre (borra turno)
 */
router.post('/bulk', requireBoss, (req, res) => {
  const { userId, items } = req.body ?? {};
  const uid = Number(userId);
  if (!uid || !userExists(uid)) return res.status(400).json({ error: 'Empleado no válido' });
  if (!Array.isArray(items) || items.length === 0 || items.length > 62) {
    return res.status(400).json({ error: 'No hay turnos que importar' });
  }
  for (const it of items) {
    if (!isDate(it?.date)) return res.status(400).json({ error: `Fecha no válida: ${it?.date}` });
    const free = it.segments == null || (Array.isArray(it.segments) && it.segments.length === 0);
    if (!free && !validSegments(it.segments)) {
      return res.status(400).json({ error: `Tramos no válidos el ${it.date}` });
    }
  }

  const saved: ReturnType<typeof serializeShift>[] = [];
  let removed = 0;
  db.transaction(() => {
    for (const it of items as ShiftInput[]) {
      if (!it.segments || it.segments.length === 0) {
        removed += db.prepare('DELETE FROM shifts WHERE user_id = ? AND date = ?').run(uid, it.date).changes;
      } else {
        saved.push(serializeShift(upsert(uid, it, req.user!.id)));
      }
    }
  })();

  emit('shift', { action: 'bulk', count: saved.length, removed, userId: uid }, { userIds: [uid], bosses: true });
  res.json({ saved: saved.length, removed, shifts: saved });
});

export default router;
