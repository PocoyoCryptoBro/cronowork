import { Router } from 'express';
import { db, publicUser, serializeShift, type SessionRow, type ShiftRow, type UserRow } from '../db.js';
import { requireAuth, requireBoss } from '../auth.js';
import { emit } from '../events.js';
import { clockStatus, serializeSession } from '../services.js';
import { isDate, isMonth, isTime, localDate, monthRange, segmentsMs } from '../time.js';

const router = Router();
router.use(requireAuth);

const clean = (v: unknown, max = 80) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * Historial agrupado por día.
 * Empleado: siempre el suyo. Jefe: userId=<id> o userId=all.
 * Incluye días con turno asignado ya pasados aunque no se fichara (balance negativo).
 */
router.get('/history', (req, res) => {
  const me = req.user!;
  const today = localDate();
  let month = isMonth(req.query.month) ? req.query.month : today.slice(0, 7);
  let { from, to } = monthRange(month);
  // Rango libre (desde/hasta): sustituye al mes
  if (req.query.from !== undefined || req.query.to !== undefined) {
    const qf = req.query.from;
    const qt = req.query.to;
    if (!isDate(qf) || !isDate(qt)) return res.status(400).json({ error: 'Fechas no válidas' });
    if (qf > qt) return res.status(400).json({ error: 'La fecha "desde" debe ser anterior a "hasta"' });
    const span = (Date.parse(qt) - Date.parse(qf)) / 86_400_000;
    if (span > 1830) return res.status(400).json({ error: 'El rango máximo es de 5 años' });
    from = qf;
    to = qt;
    month = qf.slice(0, 7);
  }

  let users: UserRow[];
  if (me.role !== 'boss') {
    users = [me];
  } else if (req.query.userId && req.query.userId !== 'all') {
    users = db.prepare('SELECT * FROM users WHERE id = ?').all(Number(req.query.userId)) as UserRow[];
  } else {
    users = db.prepare('SELECT * FROM users ORDER BY name COLLATE NOCASE').all() as UserRow[];
  }

  const now = Date.now();
  const days: unknown[] = [];
  const totals = { workedMs: 0, pauseMs: 0, assignedMs: 0, balanceMs: 0 };

  for (const u of users) {
    const sessions = db
      .prepare('SELECT * FROM sessions WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY start_at')
      .all(u.id, from, to) as SessionRow[];
    const shifts = db
      .prepare('SELECT * FROM shifts WHERE user_id = ? AND date BETWEEN ? AND ?')
      .all(u.id, from, to) as ShiftRow[];

    const byDate = new Map<string, ReturnType<typeof serializeSession>[]>();
    for (const s of sessions) {
      const arr = byDate.get(s.date) ?? [];
      arr.push(serializeSession(s, undefined, now));
      byDate.set(s.date, arr);
    }
    const shiftByDate = new Map(shifts.map((s) => [s.date, serializeShift(s)]));

    const dates = new Set<string>([...byDate.keys()]);
    for (const d of shiftByDate.keys()) if (d <= today) dates.add(d);

    for (const date of [...dates].sort().reverse()) {
      const list = byDate.get(date) ?? [];
      const shift = shiftByDate.get(date) ?? null;
      const workedMs = list.reduce((a, s) => a + s.workedMs, 0);
      const pauseMs = list.reduce((a, s) => a + s.pauseMs, 0);
      const assignedMs = shift ? segmentsMs(shift.segments) : 0;
      const ongoing = list.some((s) => !s.endAt);
      // Mientras la jornada de hoy está abierta no penaliza el balance
      const balanceMs = ongoing ? 0 : workedMs - assignedMs;
      totals.workedMs += workedMs;
      totals.pauseMs += pauseMs;
      totals.assignedMs += assignedMs;
      totals.balanceMs += balanceMs;
      days.push({
        userId: u.id,
        userName: u.name,
        date,
        sessions: list,
        shift,
        workedMs,
        pauseMs,
        assignedMs,
        balanceMs,
        ongoing,
      });
    }
  }

  days.sort((a: any, b: any) => (a.date === b.date ? a.userName.localeCompare(b.userName) : a.date < b.date ? 1 : -1));
  res.json({ month, from, to, days, totals });
});

/** Monitor en vivo: estado de cada usuario activo ahora mismo */
router.get('/live', requireBoss, (_req, res) => {
  const users = db.prepare('SELECT * FROM users WHERE active = 1 ORDER BY name COLLATE NOCASE').all() as UserRow[];
  res.json({
    serverNow: Date.now(),
    users: users.map((u) => ({ user: publicUser(u), ...clockStatus(u) })),
  });
});

// ---------- Corrección de fichajes por el jefe ----------

/** Convierte fecha + HH:MM a epoch ms en la zona horaria del servidor */
function at(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0).getTime();
}

interface SessionInput {
  date: string;
  start: string;
  end: string | null;
  pauseMinutes: number | null;
  location: string;
  partner: string;
  note: string;
}

function parseInput(body: any): SessionInput | string {
  const { date, start, end, pauseMinutes, location, partner, note } = body ?? {};
  if (!isDate(date)) return 'Fecha no válida';
  if (!isTime(start)) return 'Hora de entrada no válida';
  if (end !== null && end !== '' && end !== undefined && !isTime(end)) return 'Hora de salida no válida';
  const pm = pauseMinutes === '' || pauseMinutes == null ? null : Number(pauseMinutes);
  if (pm != null && (!Number.isFinite(pm) || pm < 0 || pm > 24 * 60)) return 'Minutos de pausa no válidos';
  return {
    date,
    start,
    end: end ? end : null,
    pauseMinutes: pm,
    location: clean(location),
    partner: clean(partner),
    note: clean(note, 300),
  };
}

function times(input: SessionInput) {
  const startAt = at(input.date, input.start);
  let endAt: number | null = null;
  if (input.end) {
    endAt = at(input.date, input.end);
    if (endAt <= startAt) endAt += 24 * 3600_000; // cruza medianoche
  }
  return { startAt, endAt };
}

function notify(userId: number) {
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  if (!u) return;
  emit('clock', { userId, status: clockStatus(u) }, { userIds: [userId], bosses: true });
}

router.post('/sessions', requireBoss, (req, res) => {
  const uid = Number(req.body?.userId);
  if (!uid || !db.prepare('SELECT id FROM users WHERE id = ?').get(uid)) {
    return res.status(400).json({ error: 'Empleado no válido' });
  }
  const input = parseInput(req.body);
  if (typeof input === 'string') return res.status(400).json({ error: input });
  if (!input.end) return res.status(400).json({ error: 'Indica la hora de salida' });
  const { startAt, endAt } = times(input);
  const pauseMs = (input.pauseMinutes ?? 0) * 60_000;
  if (endAt! - startAt <= pauseMs) return res.status(400).json({ error: 'La pausa no puede ser mayor que la jornada' });

  const info = db
    .prepare(
      `INSERT INTO sessions (user_id, date, start_at, end_at, location, partner, manual_pause_ms, edited_by, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(uid, input.date, startAt, endAt, input.location, input.partner, pauseMs, req.user!.id, input.note);
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(info.lastInsertRowid) as SessionRow;
  notify(uid);
  res.status(201).json({ session: serializeSession(row) });
});

router.put('/sessions/:id', requireBoss, (req, res) => {
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(Number(req.params.id)) as SessionRow | undefined;
  if (!row) return res.status(404).json({ error: 'Fichaje no encontrado' });
  const input = parseInput(req.body);
  if (typeof input === 'string') return res.status(400).json({ error: input });
  if (!input.end && row.end_at) return res.status(400).json({ error: 'Indica la hora de salida' });
  const { startAt, endAt } = times(input);
  if (!endAt && startAt > Date.now()) return res.status(400).json({ error: 'La entrada no puede estar en el futuro' });

  // Si el jefe indica minutos de pausa se fija manualmente; si lo deja vacío se usan las pausas reales
  const manual = input.pauseMinutes == null ? null : input.pauseMinutes * 60_000;
  if (endAt && manual != null && endAt - startAt <= manual) {
    return res.status(400).json({ error: 'La pausa no puede ser mayor que la jornada' });
  }

  db.transaction(() => {
    if (endAt) db.prepare('UPDATE pauses SET end_at = ? WHERE session_id = ? AND end_at IS NULL').run(endAt, row.id);
    db.prepare(
      `UPDATE sessions SET date = ?, start_at = ?, end_at = ?, location = ?, partner = ?, manual_pause_ms = ?,
       edited_by = ?, note = ? WHERE id = ?`
    ).run(input.date, startAt, endAt, input.location, input.partner, manual, req.user!.id, input.note, row.id);
  })();
  const updated = db.prepare('SELECT * FROM sessions WHERE id = ?').get(row.id) as SessionRow;
  notify(row.user_id);
  res.json({ session: serializeSession(updated) });
});

router.delete('/sessions/:id', requireBoss, (req, res) => {
  const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(Number(req.params.id)) as SessionRow | undefined;
  if (!row) return res.status(404).json({ error: 'Fichaje no encontrado' });
  db.prepare('DELETE FROM sessions WHERE id = ?').run(row.id);
  notify(row.user_id);
  res.json({ ok: true });
});

export default router;
