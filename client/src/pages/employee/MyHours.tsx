import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, History } from 'lucide-react';
import { Button, Empty, ErrorBox, Field, IconButton, Input, Segmented, Spinner, toast } from '../../components/ui';
import { MonthNav, StatTile } from '../../components/common';
import { HistoryDayCard } from '../../components/HistoryDayCard';
import { api } from '../../lib/api';
import { currentMonth, fmtBalance, fmtDuration, fmtMonth, todayISO } from '../../lib/dates';
import { useAsync, useRealtime } from '../../lib/hooks';
import { historyToCsv } from '../../lib/csv';
import { exportCsv } from '../../lib/native';
import { useAuth } from '../../context/AuthContext';

type Mode = 'month' | 'year' | 'range';
const PAGE = 31;

export function MyHours() {
  const { user } = useAuth();
  const [mode, setMode] = useState<Mode>('month');
  const [month, setMonth] = useState(currentMonth());
  const [year, setYear] = useState(new Date().getFullYear());
  const [from, setFrom] = useState(`${currentMonth()}-01`);
  const [to, setTo] = useState(todayISO());
  const [exporting, setExporting] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const { data, loading, error, reload } = useAsync(() => {
    if (mode === 'month') return api.history(month);
    if (mode === 'year') return api.historyRange(`${year}-01-01`, `${year}-12-31`);
    if (!from || !to) return Promise.reject(new Error('Elige las dos fechas'));
    return api.historyRange(from, to);
  }, [mode, month, year, from, to]);

  useRealtime(['clock', 'shift', 'resume'], (d, ev) => {
    if (ev === 'clock' && d?.userId !== user?.id) return;
    void reload(true);
  });

  // Desglose por meses (solo año y rango)
  const byMonth = useMemo(() => {
    if (!data) return [];
    const map = new Map<string, { workedMs: number; assignedMs: number; balanceMs: number }>();
    for (const d of data.days) {
      const k = d.date.slice(0, 7);
      const m = map.get(k) ?? { workedMs: 0, assignedMs: 0, balanceMs: 0 };
      m.workedMs += d.workedMs;
      m.assignedMs += d.assignedMs;
      m.balanceMs += d.balanceMs;
      map.set(k, m);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, [data]);

  const label = mode === 'month' ? month : mode === 'year' ? String(year) : `${from}_${to}`;

  async function doExport() {
    if (!data) return;
    setExporting(true);
    try {
      const csv = historyToCsv(data.days, false);
      await exportCsv(`cronowork_${user?.username}_${label}.csv`, csv);
    } catch (e: any) {
      if (!String(e?.message).toLowerCase().includes('cancel')) toast('No se pudo exportar: ' + e.message, 'error');
    } finally {
      setExporting(false);
    }
  }

  const t = data?.totals;
  const days = data?.days ?? [];
  const shown = mode === 'month' ? days : days.slice(0, limit);

  return (
    <div className="space-y-4 p-4">
      <Segmented
        value={mode}
        onChange={(m) => {
          setMode(m);
          setLimit(PAGE);
        }}
        options={[
          { value: 'month', label: 'Mes' },
          { value: 'year', label: 'Año' },
          { value: 'range', label: 'Fechas' },
        ]}
      />

      {mode === 'month' && <MonthNav month={month} onChange={setMonth} />}

      {mode === 'year' && (
        <div className="flex items-center justify-between rounded-2xl bg-white px-2 py-1 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
          <IconButton label="Año anterior" onClick={() => setYear(year - 1)}>
            <ChevronLeft className="h-5 w-5" />
          </IconButton>
          <div className="text-center">
            <div className="text-lg font-bold">{year}</div>
            {year !== new Date().getFullYear() && (
              <button className="text-xs font-semibold text-brand-600" onClick={() => setYear(new Date().getFullYear())}>
                Ir al año actual
              </button>
            )}
          </div>
          <IconButton label="Año siguiente" onClick={() => setYear(year + 1)}>
            <ChevronRight className="h-5 w-5" />
          </IconButton>
        </div>
      )}

      {mode === 'range' && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Desde">
            <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Hasta">
            <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
      )}

      {t && (
        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Trabajadas" value={fmtDuration(t.workedMs)} tone="brand" />
          <StatTile label="Asignadas" value={fmtDuration(t.assignedMs)} />
          <StatTile label="Balance" value={fmtBalance(t.balanceMs)} tone={t.balanceMs >= 0 ? 'pos' : 'neg'} />
        </div>
      )}

      {mode !== 'month' && byMonth.length > 1 && (
        <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-slate-800">
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:bg-slate-800/60">
            <span>Mes</span>
            <span className="text-right">Trabajadas</span>
            <span className="text-right">Balance</span>
          </div>
          {byMonth.map(([m, v]) => (
            <button
              key={m}
              onClick={() => {
                setMonth(m);
                setMode('month');
              }}
              className="grid min-h-[44px] w-full grid-cols-[1fr_auto_auto] items-center gap-x-4 border-t border-slate-100 px-4 text-left text-sm active:bg-slate-50 dark:border-slate-800 dark:active:bg-slate-800/60"
            >
              <span className="first-letter:uppercase">{fmtMonth(m)}</span>
              <span className="tabular text-right font-semibold">{fmtDuration(v.workedMs)}</span>
              <span
                className={`tabular text-right font-semibold ${v.balanceMs >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}
              >
                {fmtBalance(v.balanceMs)}
              </span>
            </button>
          ))}
        </div>
      )}

      <Button
        variant="secondary"
        className="w-full"
        icon={<Download className="h-5 w-5" />}
        loading={exporting}
        disabled={!data || data.days.length === 0}
        onClick={doExport}
      >
        {mode === 'month' ? 'Exportar CSV del mes' : mode === 'year' ? 'Exportar CSV del año' : 'Exportar CSV del periodo'}
      </Button>

      <ErrorBox message={error} />
      {loading && !data ? (
        <Spinner />
      ) : data && days.length === 0 ? (
        <Empty icon={<History className="h-7 w-7" />} title="Sin jornadas en este periodo" text="Aquí verás cada día fichado con su balance." />
      ) : (
        <div className="space-y-3">
          {shown.map((d) => (
            <HistoryDayCard key={`${d.userId}-${d.date}`} day={d} />
          ))}
          {mode !== 'month' && days.length > limit && (
            <Button variant="secondary" className="w-full" onClick={() => setLimit(limit + 60)}>
              Mostrar más días ({days.length - limit} restantes)
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
