import { useMemo, useState } from 'react';
import { Activity, Download, History, MapPin, Plus, Users } from 'lucide-react';
import { Button, Empty, ErrorBox, Segmented, Spinner, StatusBadge, inputClass, toast, cn } from '../../components/ui';
import { MonthNav, ProgressBar, StatTile } from '../../components/common';
import { HistoryDayCard } from '../../components/HistoryDayCard';
import { SessionEditModal } from '../../components/SessionEditModal';
import { api } from '../../lib/api';
import { currentMonth, fmtBalance, fmtClock, fmtDuration, fmtSegments, fmtTime } from '../../lib/dates';
import { syncServerTime, useAsync, useNow, useRealtime } from '../../lib/hooks';
import { historyToCsv } from '../../lib/csv';
import { exportCsv } from '../../lib/native';
import { useTeam } from './useTeam';
import type { LiveEntry, WorkSession } from '../../types';

export function LiveTab() {
  const [view, setView] = useState<'live' | 'history'>('live');
  return (
    <div className="space-y-4 p-4">
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'live', label: 'En vivo' },
          { value: 'history', label: 'Historial' },
        ]}
      />
      {view === 'live' ? <LiveMonitor /> : <TeamHistory />}
    </div>
  );
}

// ---------------- Monitor en tiempo real ----------------
function LiveMonitor() {
  const now = useNow(1000);
  const [fetchedAt, setFetchedAt] = useState(0);
  const { data, loading, error, reload } = useAsync(async () => {
    const r = await api.live();
    syncServerTime(r.serverNow);
    setFetchedAt(r.serverNow);
    return r.users;
  }, []);

  useRealtime(['clock', 'users', 'shift', 'resume', 'connected'], () => void reload(true));

  const entries = data ?? [];
  const working = entries.filter((e) => e.status === 'working');
  const paused = entries.filter((e) => e.status === 'paused');
  const off = entries.filter((e) => e.status === 'off');
  const order = [...working, ...paused, ...off];

  if (loading && !data) return <Spinner />;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Trabajando" value={String(working.length)} tone="pos" />
        <StatTile label="En pausa" value={String(paused.length)} />
        <StatTile label="Sin fichar" value={String(off.length)} />
      </div>
      <ErrorBox message={error} />
      {order.length === 0 && <Empty icon={<Activity className="h-7 w-7" />} title="Nadie en plantilla" />}
      {order.map((e) => (
        <LiveCard key={e.userId} entry={e} elapsed={Math.max(0, now - fetchedAt)} now={now} />
      ))}
    </div>
  );
}

function LiveCard({ entry, elapsed, now }: { entry: LiveEntry; elapsed: number; now: number }) {
  const running = entry.status === 'working';
  const sessionWorked = (entry.session?.workedMs ?? 0) + (running ? elapsed : 0);
  const todayWorked = entry.todayWorkedMs + (running ? elapsed : 0);
  const openPause = entry.session?.pauses.find((p) => !p.endAt);
  const shift = entry.todayShift;
  const location = entry.session?.location || shift?.location;
  const partner = entry.session?.partner || shift?.partner;

  return (
    <div
      className={cn(
        'animate-fade rounded-3xl border bg-white p-4 shadow-sm dark:bg-slate-900',
        entry.status === 'working' && 'border-emerald-300 dark:border-emerald-500/40',
        entry.status === 'paused' && 'border-amber-300 dark:border-amber-500/40',
        entry.status === 'off' && 'border-slate-200/70 dark:border-slate-800'
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white',
            entry.status === 'working' ? 'bg-emerald-500' : entry.status === 'paused' ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
          )}
        >
          {entry.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{entry.name}</div>
          <StatusBadge status={entry.status} />
        </div>
        <div className="text-right">
          <div className={cn('tabular text-2xl font-extrabold', entry.status === 'off' && 'text-slate-300 dark:text-slate-600')}>
            {entry.status === 'paused' && openPause ? fmtClock(now - openPause.startAt) : fmtClock(entry.status === 'off' ? todayWorked : sessionWorked)}
          </div>
          <div className="text-[11px] text-slate-400">
            {entry.status === 'paused' ? 'en pausa' : entry.status === 'working' ? `desde ${fmtTime(entry.session?.startAt)}` : 'hoy'}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
        <span className="tabular">{shift ? `Turno: ${fmtSegments(shift.segments)}` : 'Día libre'}</span>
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
      </div>
      {(entry.assignedMs > 0 || todayWorked > 0) && (
        <div className="mt-2.5">
          <ProgressBar value={todayWorked} max={entry.assignedMs} />
          <div className="tabular mt-1 text-right text-[11px] text-slate-400">
            {fmtDuration(todayWorked)} / {fmtDuration(entry.assignedMs)}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------- Historial global ----------------
function TeamHistory() {
  const { users } = useTeam();
  const [filter, setFilter] = useState<'all' | number>('all');
  const [month, setMonth] = useState(currentMonth());
  const [editing, setEditing] = useState<WorkSession | null>(null);
  const [creating, setCreating] = useState<{ userId?: number; date?: string; location?: string; partner?: string } | null>(null);
  const [exporting, setExporting] = useState(false);

  const { data, loading, error, reload } = useAsync(() => api.history(month, filter), [month, filter]);
  useRealtime(['clock', 'shift', 'resume'], () => void reload(true));

  const perUser = useMemo(() => {
    const map = new Map<string, { worked: number; assigned: number; balance: number }>();
    for (const d of data?.days ?? []) {
      const m = map.get(d.userName) ?? { worked: 0, assigned: 0, balance: 0 };
      m.worked += d.workedMs;
      m.assigned += d.assignedMs;
      m.balance += d.balanceMs;
      map.set(d.userName, m);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [data]);

  async function doExport() {
    if (!data) return;
    setExporting(true);
    try {
      const name = filter === 'all' ? 'equipo' : users.find((u) => u.id === filter)?.username ?? 'empleado';
      await exportCsv(`cronowork_${name}_${month}.csv`, historyToCsv(data.days, true));
    } catch (e: any) {
      if (!String(e?.message).toLowerCase().includes('cancel')) toast('No se pudo exportar: ' + e.message, 'error');
    } finally {
      setExporting(false);
    }
  }

  const t = data?.totals;

  return (
    <div className="space-y-3">
      <select
        value={filter}
        onChange={(e) => setFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
        className={`${inputClass} select-arrow font-semibold`}
        aria-label="Filtrar por empleado"
      >
        <option value="all">Todo el equipo</option>
        {users.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
            {!u.active ? ' (inactivo)' : ''}
          </option>
        ))}
      </select>
      <MonthNav month={month} onChange={setMonth} />

      {t && (
        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Fichadas" value={fmtDuration(t.workedMs)} tone="brand" />
          <StatTile label="Asignadas" value={fmtDuration(t.assignedMs)} />
          <StatTile label="Balance" value={fmtBalance(t.balanceMs)} tone={t.balanceMs >= 0 ? 'pos' : 'neg'} />
        </div>
      )}

      {filter === 'all' && perUser.length > 1 && (
        <div className="rounded-3xl border border-slate-200/70 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-slate-400">Resumen por empleado</div>
          {perUser.map(([name, v]) => (
            <div key={name} className="tabular flex items-center justify-between border-b border-slate-100 px-1 py-2 text-sm last:border-0 dark:border-slate-800">
              <span className="font-semibold">{name}</span>
              <span className="text-slate-500">
                {fmtDuration(v.worked)} / {fmtDuration(v.assigned)}{' '}
                <span className={v.balance >= 0 ? 'font-bold text-emerald-600' : 'font-bold text-rose-600'}>{fmtBalance(v.balance)}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" icon={<Download className="h-5 w-5" />} loading={exporting} disabled={!data?.days.length} onClick={doExport}>
          CSV
        </Button>
        <Button
          variant="secondary"
          icon={<Plus className="h-5 w-5" />}
          onClick={() => setCreating({ userId: filter === 'all' ? undefined : filter })}
        >
          Fichaje
        </Button>
      </div>

      <ErrorBox message={error} />
      {loading && !data ? (
        <Spinner />
      ) : data && data.days.length === 0 ? (
        <Empty icon={<History className="h-7 w-7" />} title="Sin registros este mes" />
      ) : (
        <div className="space-y-3">
          {data?.days.map((d) => (
            <HistoryDayCard
              key={`${d.userId}-${d.date}`}
              day={d}
              showEmployee={filter === 'all'}
              onEditSession={(s) => setEditing(s)}
              onAddSession={() =>
                setCreating({ userId: d.userId, date: d.date, location: d.shift?.location, partner: d.shift?.partner })
              }
            />
          ))}
        </div>
      )}

      <SessionEditModal
        open={!!editing || !!creating}
        onClose={() => {
          setEditing(null);
          setCreating(null);
        }}
        session={editing}
        defaults={creating ?? undefined}
        employees={users.filter((u) => u.active)}
        onSaved={() => void reload(true)}
      />
    </div>
  );
}
