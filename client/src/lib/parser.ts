import type { Segment } from '../types';
import { addDays, segmentsMs } from './dates';

/**
 * Parser del importador "Pegar horario".
 *
 * Formatos admitidos por línea (mayúsculas/acentos indiferentes):
 *   Lunes 9:30 - 20:30 Tudelilla con Carlos
 *   Martes 11:00 - 14:00 - 17:00 - 20:00 Haro con Ana
 *   Mié 11-14 y 17-20 Haro
 *   Jueves 9.30 a 14.00, 16:00 a 20h con Carlos
 *   Viernes libre        (o "descanso" / "fiesta") -> día libre (borra el turno)
 *   12/12 9:00 - 15:00 Haro   (también admite fecha dd/mm o dd/mm/aaaa)
 */

export interface ParsedLine {
  raw: string;
  lineNo: number;
  date: string | null;
  dayLabel: string;
  segments: Segment[];
  location: string;
  partner: string;
  free: boolean;
  totalMs: number;
  error?: string;
}

const DAY_WORDS: [RegExp, number][] = [
  [/^(lunes|lun|lu|l)$/, 0],
  [/^(martes|mar|ma|m)$/, 1],
  [/^(miercoles|mie|mi|x)$/, 2],
  [/^(jueves|jue|ju|j)$/, 3],
  [/^(viernes|vie|vi|v)$/, 4],
  [/^(sabado|sab|sa|s)$/, 5],
  [/^(domingo|dom|do|d)$/, 6],
];

const FREE_RE = /^(libre|descanso|fiesta|vacaciones|off|no trabaja)\b/;

function strip(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function normTime(h: string, m?: string): string | null {
  const hh = Number(h);
  const mm = m ? Number(m) : 0;
  if (hh > 24 || mm > 59) return null;
  const H = hh === 24 ? 0 : hh;
  return `${String(H).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function capitalize(s: string): string {
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/** Token de hora: 9, 09, 9:30, 9.30, 9h, 9h30, 20h */
const TIME_TOKEN = /^(\d{1,2})(?:[:.h](\d{2}))?h?$/i;
/** Separadores permitidos entre horas */
const SEP_TOKEN = /^(-|–|—|a|y|hasta|de|,|\/|\+)$/i;

export function parseLine(raw: string, lineNo: number, monday: string): ParsedLine | null {
  const line = raw.trim();
  if (!line) return null;

  const base: ParsedLine = {
    raw: line,
    lineNo,
    date: null,
    dayLabel: '',
    segments: [],
    location: '',
    partner: '',
    free: false,
    totalMs: 0,
  };

  // Separa guiones pegados a números ("9:30-20:30") y comas, para tokenizar
  const spaced = line
    .replace(/(\d)\s*[-–—]\s*(\d)/g, '$1 - $2')
    .replace(/,/g, ' , ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = spaced.split(' ');
  let i = 0;

  // 1) Día de la semana o fecha
  const first = strip(tokens[0]).replace(/[:.]$/, '');
  const dm = first.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (dm) {
    const yearBase = Number(monday.slice(0, 4));
    let y = dm[3] ? Number(dm[3]) : yearBase;
    if (y < 100) y += 2000;
    const date = `${y}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
    base.date = date;
    base.dayLabel = tokens[0];
    i = 1;
  } else {
    const found = DAY_WORDS.find(([re]) => re.test(first));
    if (!found) return { ...base, error: 'No se reconoce el día de la semana' };
    base.date = addDays(monday, found[1]);
    base.dayLabel = tokens[0].replace(/[:.]$/, '');
    i = 1;
  }

  // 2) ¿Día libre?
  const rest = strip(tokens.slice(i).join(' '));
  if (FREE_RE.test(rest)) return { ...base, free: true };

  // 3) Horas: secuencia de tokens de hora separados por "-", "a", "y", ","...
  const times: string[] = [];
  while (i < tokens.length) {
    const t = tokens[i];
    const m = t.match(TIME_TOKEN);
    if (m) {
      const nt = normTime(m[1], m[2]);
      if (!nt) return { ...base, error: `Hora no válida: ${t}` };
      times.push(nt);
      i++;
      continue;
    }
    if (SEP_TOKEN.test(t) && times.length > 0 && i + 1 < tokens.length && TIME_TOKEN.test(tokens[i + 1])) {
      i++;
      continue;
    }
    if (strip(t) === 'de' && times.length === 0) {
      i++;
      continue;
    }
    break;
  }

  if (times.length === 0) return { ...base, error: 'No se encontraron horas (formato HH:MM - HH:MM)' };
  if (times.length % 2 !== 0) return { ...base, error: 'Número impar de horas: falta la hora de fin de algún tramo' };

  for (let k = 0; k < times.length; k += 2) base.segments.push({ start: times[k], end: times[k + 1] });

  // 4) Ubicación y compañero: "<ubicación> con <compañero>"
  let tail = tokens.slice(i).join(' ').replace(/^[,\s-]+/, '').trim();
  const conMatch = tail.match(/(^|\s)con\s+(.+)$/i);
  if (conMatch) {
    base.partner = capitalize(conMatch[2].replace(/[.,;]+$/, '').trim());
    tail = tail.slice(0, conMatch.index).trim();
  }
  base.location = capitalize(tail.replace(/^(en|en el|en la)\s+/i, '').replace(/[.,;]+$/, '').trim());
  base.totalMs = segmentsMs(base.segments);
  return base;
}

export function parseSchedule(text: string, monday: string): ParsedLine[] {
  return text
    .split(/\r?\n/)
    .map((l, idx) => parseLine(l, idx + 1, monday))
    .filter((x): x is ParsedLine => x !== null);
}
