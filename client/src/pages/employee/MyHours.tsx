import { useState } from 'react';
import { Download, History } from 'lucide-react';
import { Button, Empty, ErrorBox, Spinner, toast } from '../../components/ui';
import { MonthNav, StatTile } from '../../components/common';
import { HistoryDayCard } from '../../components/HistoryDayCard';
import { api } from '../../lib/api';
import { currentMonth, fmtBalance, fmtDuration } from '../../lib/dates';
import { useAsync, useRealtime } from '../../lib/hooks';
import { historyToCsv } from '../../lib/csv';
import { exportCsv } from '../../lib/native';
import { useAuth } from '../../context/AuthContext';

export function MyHours() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const [exporting, setExporting] = useState(false);
  const { data, loading, error, reload } = useAsync(() => api.history(month), [month]);

  useRealtime(['clock', 'shift', 'resume'], (d, ev) => {
    if (ev === 'clock' && d?.userId !== user?.id) return;
    void reload(true);
  });

  async function doExport() {
    if (!data) return;
    setExporting(true);
    try {
      const csv = historyToCsv(data.days, false);
      await exportCsv(`cronowork_${user?.username}_${month}.csv`, csv);
    } catch (e: any) {
      if (!String(e?.message).toLowerCase().includes('cancel')) toast('No se pudo exportar: ' + e.message, 'error');
    } finally {
      setExporting(false);
    }
  }

  const t = data?.totals;

  return (
    <div className="space-y-4 p-4">
      <MonthNav month={month} onChange={setMonth} />

      {t && (
        <div className="grid grid-cols-3 gap-2">
          <StatTile label="Trabajadas" value={fmtDuration(t.workedMs)} tone="brand" />
          <StatTile label="Asignadas" value={fmtDuration(t.assignedMs)} />
          <StatTile label="Balance" value={fmtBalance(t.balanceMs)} tone={t.balanceMs >= 0 ? 'pos' : 'neg'} />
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
        Exportar CSV del mes
      </Button>

      <ErrorBox message={error} />
      {loading && !data ? (
        <Spinner />
      ) : data && data.days.length === 0 ? (
        <Empty icon={<History className="h-7 w-7" />} title="Sin jornadas este mes" text="Aquí verás cada día fichado con su balance." />
      ) : (
        <div className="space-y-3">
          {data?.days.map((d) => (
            <HistoryDayCard key={`${d.userId}-${d.date}`} day={d} />
          ))}
        </div>
      )}
    </div>
  );
}
