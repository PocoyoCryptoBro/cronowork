import { Coffee, LogIn, LogOut, MapPin, Pencil, Plus, Users } from 'lucide-react';
import type { HistoryDay, WorkSession } from '../types';
import { fmtBalance, fmtDayLong, fmtDuration, fmtSegments, fmtTime } from '../lib/dates';
import { Badge, cn } from './ui';

export function HistoryDayCard({
  day,
  showEmployee,
  onEditSession,
  onAddSession,
}: {
  day: HistoryDay;
  showEmployee?: boolean;
  onEditSession?: (s: WorkSession) => void;
  onAddSession?: () => void;
}) {
  const balanceMin = Math.round(day.balanceMs / 60000);
  const location = day.sessions.find((s) => s.location)?.location || day.shift?.location;
  const partner = day.sessions.find((s) => s.partner)?.partner || day.shift?.partner;

  return (
    <div className="animate-fade rounded-3xl border border-slate-200/70 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {showEmployee && <div className="text-xs font-bold uppercase tracking-wide text-brand-600">{day.userName}</div>}
          <div className="font-bold">{fmtDayLong(day.date)}</div>
          <div className="mt-0.5 text-xs text-slate-400">
            {day.shift ? <>Asignado: {fmtSegments(day.shift.segments)}</> : 'Sin turno asignado (horas extra)'}
          </div>
        </div>
        {day.ongoing ? (
          <Badge tone="green">En curso</Badge>
        ) : (
          <span
            className={cn(
              'tabular shrink-0 rounded-full px-3 py-1 text-sm font-bold',
              balanceMin > 0 && 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
              balanceMin < 0 && 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
              balanceMin === 0 && 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            )}
          >
            {fmtBalance(day.balanceMs)}
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-slate-50 py-2 dark:bg-slate-800/60">
          <div className="text-[10px] font-semibold uppercase text-slate-400">Neto</div>
          <div className="tabular font-bold">{fmtDuration(day.workedMs)}</div>
        </div>
        <div className="rounded-2xl bg-slate-50 py-2 dark:bg-slate-800/60">
          <div className="text-[10px] font-semibold uppercase text-slate-400">Pausa</div>
          <div className="tabular font-bold">{fmtDuration(day.pauseMs)}</div>
        </div>
        <div className="rounded-2xl bg-slate-50 py-2 dark:bg-slate-800/60">
          <div className="text-[10px] font-semibold uppercase text-slate-400">Asignado</div>
          <div className="tabular font-bold">{fmtDuration(day.assignedMs)}</div>
        </div>
      </div>

      {day.sessions.length > 0 ? (
        <div className="mt-3 space-y-1.5">
          {day.sessions.map((s) => (
            <div key={s.id} className="flex items-center gap-2 text-sm">
              <span className="tabular inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                <LogIn className="h-3.5 w-3.5" />
                {fmtTime(s.startAt)}
              </span>
              <span className="text-slate-300">→</span>
              <span className="tabular inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                <LogOut className="h-3.5 w-3.5" />
                {s.endAt ? fmtTime(s.endAt) : 'en curso'}
              </span>
              {s.pauseMs > 0 && (
                <span className="tabular inline-flex items-center gap-1 text-xs text-amber-600">
                  <Coffee className="h-3 w-3" />
                  {fmtDuration(s.pauseMs)}
                </span>
              )}
              {s.edited && <span className="text-[10px] font-semibold uppercase text-slate-400">corregido</span>}
              {onEditSession && (
                <button
                  onClick={() => onEditSession(s)}
                  aria-label="Corregir fichaje"
                  className="ml-auto flex h-9 w-9 items-center justify-center rounded-full text-slate-500 active:bg-slate-100 dark:active:bg-slate-800"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-3 text-sm font-medium text-rose-500">Sin fichajes este día</div>
      )}

      {(location || partner || onAddSession) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" /> {location}
            </span>
          )}
          {partner && (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" /> con {partner}
            </span>
          )}
          {onAddSession && (
            <button
              onClick={onAddSession}
              className="ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-full px-2 font-semibold text-brand-600 active:bg-brand-50 dark:active:bg-brand-500/10"
            >
              <Plus className="h-3.5 w-3.5" /> Añadir fichaje
            </button>
          )}
        </div>
      )}
    </div>
  );
}
