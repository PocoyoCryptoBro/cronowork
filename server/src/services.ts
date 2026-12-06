import { db, serializeShift, type PauseRow, type SessionRow, type ShiftRow, type UserRow } from './db.js';
import { localDate, segmentsMs } from './time.js';

export type ClockStatus = 'off' | 'working' | 'paused';

const qActive = db.prepare('SELECT * FROM sessions WHERE user_id = ? AND end_at IS NULL ORDER BY start_at DESC LIMIT 1');
const qPauses = db.prepare('SELECT * FROM pauses WHERE session_id = ? ORDER BY start_at');
const qShift = db.prepare('SELECT * FROM shifts WHERE user_id = ? AND date = ?');
const qSessionsDay = db.prepare('SELECT * FROM sessions WHERE user_id = ? AND date = ? ORDER BY start_at');

export function getActiveSession(userId: number): SessionRow | undefined {
  return qActive.get(userId) as SessionRow | undefined;
}

export function getPauses(sessionId: number): PauseRow[] {
  return qPauses.all(sessionId) as PauseRow[];
}

export function getShift(userId: number, date: string) {
  const row = qShift.get(userId, date) as ShiftRow | undefined;
  return row ? serializeShift(row) : null;
}

/** Calcula tiempo neto trabajado y en pausa de una sesión */
export function computeSession(s: SessionRow, pauses: PauseRow[], now = Date.now()) {
  const end = s.end_at ?? now;
  let pauseMs: number;
  if (s.manual_pause_ms != null) {
    pauseMs = s.manual_pause_ms;
  } else {
    pauseMs = pauses.reduce((acc, p) => acc + ((p.end_at ?? (s.end_at ?? now)) - p.start_at), 0);
  }
  const workedMs = Math.max(0, end - s.start_at - pauseMs);
  return { workedMs, pauseMs };
}

export function serializeSession(s: SessionRow, pauses?: PauseRow[], now = Date.now()) {
  const p = pauses ?? getPauses(s.id);
  const { workedMs, pauseMs } = computeSession(s, p, now);
  const openPause = !s.end_at && p.some((x) => x.end_at == null);
  return {
    id: s.id,
    userId: s.user_id,
    date: s.date,
    startAt: s.start_at,
    endAt: s.end_at,
    location: s.location,
    partner: s.partner,
    note: s.note,
    edited: s.edited_by != null,
    pauses: p.map((x) => ({ id: x.id, startAt: x.start_at, endAt: x.end_at })),
    pauseMs,
    workedMs,
    status: (s.end_at ? 'off' : openPause ? 'paused' : 'working') as ClockStatus,
  };
}

/** Estado completo de fichaje de un usuario (lo que ve en la pestaña Fichar) */
export function clockStatus(user: UserRow) {
  const now = Date.now();
  const today = localDate(now);
  const active = getActiveSession(user.id);
  const todaySessions = (qSessionsDay.all(user.id, today) as SessionRow[]).map((s) => serializeSession(s, undefined, now));
  // Si la sesión activa empezó ayer (turno nocturno), también cuenta
  const activeSer = active ? serializeSession(active, undefined, now) : null;
  const list = activeSer && activeSer.date !== today ? [...todaySessions, activeSer] : todaySessions;
  const todayWorkedMs = list.reduce((a, s) => a + s.workedMs, 0);
  const todayPauseMs = list.reduce((a, s) => a + s.pauseMs, 0);
  const shift = getShift(user.id, today);
  return {
    userId: user.id,
    name: user.name,
    username: user.username,
    status: (activeSer?.status ?? 'off') as ClockStatus,
    session: activeSer,
    todaySessions: list,
    todayWorkedMs,
    todayPauseMs,
    todayShift: shift,
    assignedMs: shift ? segmentsMs(shift.segments) : 0,
    serverNow: now,
  };
}
