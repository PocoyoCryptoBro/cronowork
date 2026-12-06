export interface Segment {
  start: string; // HH:MM
  end: string; // HH:MM
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha local (según TZ del contenedor) en formato YYYY-MM-DD */
export function localDate(ms: number = Date.now()): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDate(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export function isMonth(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}$/.test(s);
}

export function isTime(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

export function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

/** Minutos de un tramo; si end <= start se entiende que cruza medianoche */
export function segmentMinutes(s: Segment): number {
  let diff = toMinutes(s.end) - toMinutes(s.start);
  if (diff <= 0) diff += 24 * 60;
  return diff;
}

export function segmentsMs(segments: Segment[]): number {
  return segments.reduce((acc, s) => acc + segmentMinutes(s), 0) * 60_000;
}

export function validSegments(v: unknown): v is Segment[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.length <= 6 &&
    v.every((s) => s && isTime((s as Segment).start) && isTime((s as Segment).end))
  );
}

export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { from: `${month}-01`, to: `${month}-${pad(last)}` };
}

/** Lista de fechas YYYY-MM-DD entre from y to (inclusive) */
export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  const [y, m, d] = from.split('-').map(Number);
  const cur = new Date(y, m - 1, d, 12);
  while (localDate(cur.getTime()) <= to) {
    out.push(localDate(cur.getTime()));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}
