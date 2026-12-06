import { useState } from 'react';
import { Lock } from 'lucide-react';
import { ErrorBox, Spinner } from '../../components/ui';
import { StatTile, WeekNav } from '../../components/common';
import { ShiftDayCard } from '../../components/ShiftDayCard';
import { api } from '../../lib/api';
import { addDays, fmtBalance, fmtDuration, mondayOf, segmentsMs, todayISO, weekDates } from '../../lib/dates';
import { useAsync, useRealtime } from '../../lib/hooks';
import { useAuth } from '../../context/AuthContext';
import type { HistoryDay, Shift } from '../../types';

/** Cuadrante semanal del empleado: estrictamente solo lectura */
export function MySchedule() {
  const { user } = useAuth();
  const [monday, setMonday] = useState(mondayOf(todayISO()));
  const sunday = addDays(monday, 6);

  const { data, loading, error, reload } = useAsync(async () => {
    const months = Array.from(new Set([monday.slice(0, 7), sunday.slice(0, 7)]));
    const [shiftsRes, ...histories] = await Promise.all([
      api.shifts(monday, sunday),
      ...months.map((m) => api.history(m)),
    ]);
    const days: HistoryDay[] = histories.flatMap((h) => h.days).filter((d) => d.date >= monday && d.date <= sunday);
    return { shifts: shiftsRes.shifts, days };
  }, [monday]);

  useRealtime(['shift', 'clock', 'resume'], (d, ev) => {
    if (ev === 'clock' && d?.userId !== user?.id) return;
    void reload(true);
  });

  const byDate = new Map<string, Shift>((data?.shifts ?? []).map((s) => [s.date, s]));
  const workedByDate = new Map<string, number>((data?.days ?? []).map((d) => [d.date, d.workedMs]));
  const assigned = (data?.shifts ?? []).reduce((a, s) => a + segmentsMs(s.segments), 0);
  const worked = (data?.days ?? []).reduce((a, d) => a + d.workedMs, 0);

  return (
    <div className="space-y-4 p-4">
      <WeekNav monday={monday} onChange={setMonday} />

      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Asignadas" value={fmtDuration(assigned)} tone="brand" />
        <StatTile label="Trabajadas" value={fmtDuration(worked)} />
        <StatTile label="Balance" value={fmtBalance(worked - assigned)} tone={worked - assigned >= 0 ? 'pos' : 'neg'} />
      </div>

      <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
        <Lock className="h-3 w-3" /> Cuadrante asignado por el jefe · solo lectura
      </div>

      <ErrorBox message={error} />
      {loading && !data ? (
        <Spinner />
      ) : (
        <div className="space-y-2.5">
          {weekDates(monday).map((d) => (
            <ShiftDayCard key={d} date={d} shift={byDate.get(d) ?? null} workedMs={workedByDate.get(d)} />
          ))}
        </div>
      )}
    </div>
  );
}
