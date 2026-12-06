import { ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import { addDays, addMonths, currentMonth, fmtMonth, fmtWeekRange, mondayOf, todayISO } from '../lib/dates';
import { cn } from './ui';

export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={cn(
          'flex items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/30',
          size === 'lg' ? 'h-16 w-16' : 'h-9 w-9 rounded-xl'
        )}
      >
        <Clock3 className={size === 'lg' ? 'h-9 w-9' : 'h-5 w-5'} strokeWidth={2.4} />
      </div>
      {size === 'md' && <span className="text-lg font-extrabold tracking-tight">CronoWork</span>}
    </div>
  );
}

function NavShell({
  label,
  sub,
  onPrev,
  onNext,
  onToday,
  isCurrent,
}: {
  label: string;
  sub?: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  isCurrent: boolean;
}) {
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
      <button
        onClick={onPrev}
        aria-label="Anterior"
        className="flex h-11 w-11 items-center justify-center rounded-xl active:bg-slate-100 dark:active:bg-slate-800"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button onClick={onToday} className="flex-1 text-center">
        <div className="text-[15px] font-bold leading-tight">{label}</div>
        <div className={cn('text-xs', isCurrent ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400')}>
          {isCurrent ? sub ?? 'Actual' : 'Toca para volver a hoy'}
        </div>
      </button>
      <button
        onClick={onNext}
        aria-label="Siguiente"
        className="flex h-11 w-11 items-center justify-center rounded-xl active:bg-slate-100 dark:active:bg-slate-800"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

export function WeekNav({ monday, onChange }: { monday: string; onChange: (m: string) => void }) {
  const current = mondayOf(todayISO());
  return (
    <NavShell
      label={fmtWeekRange(monday)}
      sub="Semana actual"
      isCurrent={monday === current}
      onPrev={() => onChange(addDays(monday, -7))}
      onNext={() => onChange(addDays(monday, 7))}
      onToday={() => onChange(current)}
    />
  );
}

export function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <NavShell
      label={fmtMonth(month)}
      sub="Mes actual"
      isCurrent={month === currentMonth()}
      onPrev={() => onChange(addMonths(month, -1))}
      onNext={() => onChange(addMonths(month, 1))}
      onToday={() => onChange(currentMonth())}
    />
  );
}

export function StatTile({ label, value, tone }: { label: string; value: string; tone?: 'pos' | 'neg' | 'brand' }) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div
        className={cn(
          'tabular mt-0.5 text-lg font-bold',
          tone === 'pos' && 'text-emerald-600 dark:text-emerald-400',
          tone === 'neg' && 'text-rose-600 dark:text-rose-400',
          tone === 'brand' && 'text-brand-600 dark:text-brand-400'
        )}
      >
        {value}
      </div>
    </div>
  );
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : value > 0 ? 100 : 0;
  const over = max > 0 ? value > max : value > 0;
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div
        className={cn('h-full rounded-full transition-all duration-700', over ? 'bg-amber-500' : 'bg-brand-600')}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
