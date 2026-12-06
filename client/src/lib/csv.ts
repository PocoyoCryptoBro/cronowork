import type { HistoryDay } from '../types';
import { fmtBalance, fmtDuration, fmtSegments, fmtTime } from './dates';

function cell(v: string | number): string {
  const s = String(v ?? '');
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const hours = (ms: number) => (ms / 3600000).toFixed(2).replace('.', ',');

/**
 * CSV con separador ";" (lo que abre bien Excel en español).
 * Una fila por fichaje; los días con turno y sin fichaje salen con entrada/salida vacías.
 */
export function historyToCsv(days: HistoryDay[], includeEmployee: boolean): string {
  const header = [
    ...(includeEmployee ? ['Empleado'] : []),
    'Fecha',
    'Entrada',
    'Salida',
    'Tiempo neto',
    'Horas netas',
    'Pausa',
    'Ubicación',
    'Compañero',
    'Turno asignado',
    'Horas asignadas (día)',
    'Balance (día)',
    'Corregido por jefe',
  ];
  const rows: string[] = [header.map(cell).join(';')];

  const chronological = [...days].sort((a, b) =>
    a.date === b.date ? a.userName.localeCompare(b.userName) : a.date < b.date ? -1 : 1
  );

  for (const d of chronological) {
    const shiftText = d.shift ? fmtSegments(d.shift.segments) : 'Día libre';
    const list = d.sessions.length ? d.sessions : [null];
    list.forEach((s, idx) => {
      const first = idx === 0;
      rows.push(
        [
          ...(includeEmployee ? [d.userName] : []),
          d.date,
          s ? fmtTime(s.startAt) : '',
          s ? (s.endAt ? fmtTime(s.endAt) : 'En curso') : '',
          s ? fmtDuration(s.workedMs) : '0h 00m',
          s ? hours(s.workedMs) : '0,00',
          s ? fmtDuration(s.pauseMs) : '0h 00m',
          s?.location || d.shift?.location || '',
          s?.partner || d.shift?.partner || '',
          first ? shiftText : '',
          first ? hours(d.assignedMs) : '',
          first ? (d.ongoing ? '' : fmtBalance(d.balanceMs)) : '',
          s?.edited ? 'Sí' : '',
        ]
          .map(cell)
          .join(';')
      );
    });
  }
  return rows.join('\r\n');
}
