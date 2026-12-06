import { Lock, MapPin, Pencil, Plus, Trash2, Users } from 'lucide-react';
import type { Shift } from '../types';
import { DAY_NAMES, dayIndex, fmtDuration, fromISO, segmentsMs, todayISO } from '../lib/dates';
import { cn } from './ui';

/** Tarjeta de un día del cuadrante. Sin onEdit/onDelete = solo lectura. */
export function ShiftDayCard({
  date,
  shift,
  workedMs,
  onEdit,
  onDelete,
}: {
  date: string;
  shift: Shift | null;
  workedMs?: number;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const isToday = date === todayISO();
  const d = fromISO(date);
  const editable = !!onEdit;

  return (
    <div
      className={cn(
        'animate-fade flex gap-3 rounded-3xl border bg-white p-3.5 shadow-sm dark:bg-slate-900',
        isToday ? 'border-brand-400 ring-2 ring-brand-500/20 dark:border-brand-500' : 'border-slate-200/70 dark:border-slate-800'
      )}
    >
      <div
        className={cn(
          'flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl py-2',
          isToday ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
        )}
      >
        <span className="text-[11px] font-semibold uppercase">{DAY_NAMES[dayIndex(date)].slice(0, 3)}</span>
        <span className="tabular text-xl font-extrabold leading-none">{d.getDate()}</span>
      </div>

      <div className="min-w-0 flex-1">
        {shift ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {shift.segments.map((s, i) => (
                <span
                  key={i}
                  className="tabular rounded-lg bg-brand-50 px-2 py-1 text-sm font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                >
                  {s.start} - {s.end}
                </span>
              ))}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
              {shift.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {shift.location}
                </span>
              )}
              {shift.partner && (
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> con {shift.partner}
                </span>
              )}
            </div>
            <div className="tabular mt-1 text-xs text-slate-400">
              {fmtDuration(segmentsMs(shift.segments))} previstas
              {workedMs !== undefined && workedMs > 0 && <> · {fmtDuration(workedMs)} fichadas</>}
            </div>
            {shift.notes && <div className="mt-1 text-xs italic text-slate-500">{shift.notes}</div>}
          </>
        ) : (
          <div className="flex h-full flex-col justify-center">
            <span className="font-semibold text-slate-400">Día libre</span>
            {workedMs !== undefined && workedMs > 0 && (
              <span className="tabular text-xs text-amber-600">{fmtDuration(workedMs)} extra fichadas</span>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-center justify-center gap-1">
        {editable ? (
          <>
            <button
              onClick={onEdit}
              aria-label={shift ? 'Editar turno' : 'Asignar turno'}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 active:scale-95 dark:bg-slate-800 dark:text-slate-200"
            >
              {shift ? <Pencil className="h-4 w-4" /> : <Plus className="h-5 w-5" />}
            </button>
            {shift && onDelete && (
              <button
                onClick={onDelete}
                aria-label="Eliminar turno"
                className="flex h-11 w-11 items-center justify-center rounded-full text-rose-500 active:scale-95 active:bg-rose-50 dark:active:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </>
        ) : (
          shift && <Lock className="h-4 w-4 text-slate-300 dark:text-slate-600" aria-label="Solo lectura" />
        )}
      </div>
    </div>
  );
}
