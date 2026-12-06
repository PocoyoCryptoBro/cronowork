import type { Segment } from '../types';

const pad = (n: number) => String(n).padStart(2, '0');

export const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const DAY_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Lunes de la semana de la fecha dada */
export function mondayOf(iso: string): string {
  const d = fromISO(iso);
  const dow = (d.getDay() + 6) % 7; // 0 = lunes
  d.setDate(d.getDate() - dow);
  return toISO(d);
}

export function weekDates(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Índice 0..6 (lunes..domingo) */
export function dayIndex(iso: string): number {
  return (fromISO(iso).getDay() + 6) % 7;
}

export function fmtDayLong(iso: string): string {
  const d = fromISO(iso);
  return `${DAY_NAMES[dayIndex(iso)]} ${d.getDate()} de ${MONTH_NAMES[d.getMonth()]}`;
}

export function fmtDayShort(iso: string): string {
  const d = fromISO(iso);
  return `${DAY_SHORT[dayIndex(iso)]} ${d.getDate()}/${d.getMonth() + 1}`;
}

export function fmtWeekRange(monday: string): string {
  const a = fromISO(monday);
  const b = fromISO(addDays(monday, 6));
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} – ${b.getDate()} ${MONTH_NAMES[b.getMonth()]} ${b.getFullYear()}`;
  return `${a.getDate()} ${MONTH_NAMES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MONTH_NAMES[b.getMonth()].slice(0, 3)} ${b.getFullYear()}`;
}

export function currentMonth(): string {
  return todayISO().slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function fmtMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  const name = MONTH_NAMES[m - 1];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
}

/** HH:MM de un instante */
export function fmtTime(ms: number | null | undefined): string {
  if (ms == null) return '--:--';
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** HH:MM:SS para cronómetros */
export function fmtClock(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
}

/** "7h 30m" */
export function fmtDuration(ms: number): string {
  const totalMin = Math.round(Math.abs(ms) / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${pad(m)}m`;
}

/** "+0h 15m" / "-0h 30m" */
export function fmtBalance(ms: number): string {
  const sign = Math.round(ms / 60000) < 0 ? '-' : '+';
  return `${sign}${fmtDuration(ms)}`;
}

export function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function segmentMinutes(s: Segment): number {
  let diff = toMinutes(s.end) - toMinutes(s.start);
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export function segmentsMs(segments: Segment[]): number {
  return segments.reduce((a, s) => a + segmentMinutes(s), 0) * 60000;
}

export function fmtSegments(segments: Segment[]): string {
  return segments.map((s) => `${s.start} - ${s.end}`).join('  ·  ');
}

export function isValidTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}
