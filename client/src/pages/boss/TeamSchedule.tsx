import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, UserRound } from 'lucide-react';
import { Button, ConfirmModal, Empty, ErrorBox, Spinner, inputClass, toast } from '../../components/ui';
import { StatTile, WeekNav } from '../../components/common';
import { ShiftDayCard } from '../../components/ShiftDayCard';
import { ShiftModal } from '../../components/ShiftModal';
import { ImportModal } from '../../components/ImportModal';
import { api } from '../../lib/api';
import { addDays, fmtDayLong, fmtDuration, mondayOf, segmentsMs, todayISO, weekDates } from '../../lib/dates';
import { useAsync, useRealtime } from '../../lib/hooks';
import { useTeam } from './useTeam';
import type { Shift } from '../../types';

export function TeamSchedule() {
  const { active, loading: loadingTeam } = useTeam();
  const [userId, setUserId] = useState<number>(0);
  const [monday, setMonday] = useState(mondayOf(todayISO()));
  const [editDate, setEditDate] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Shift | null>(null);
  const [deleting, setDeleting] = useState(false);
  const sunday = addDays(monday, 6);

  // Seleccionar por defecto el primer empleado
  useEffect(() => {
    if (!active.length) return;
    if (!active.some((u) => u.id === userId)) {
      setUserId((active.find((u) => u.role === 'employee') ?? active[0]).id);
    }
  }, [active, userId]);

  const employee = active.find((u) => u.id === userId);

  const { data, loading, error, reload } = useAsync(
    async () => (userId ? (await api.shifts(monday, sunday, userId)).shifts : []),
    [userId, monday]
  );

  useRealtime(['shift', 'resume'], (d, ev) => {
    if (ev === 'shift' && d?.shift && d.shift.userId !== userId && d.userId !== userId) return;
    void reload(true);
  });

  const byDate = new Map<string, Shift>((data ?? []).map((s) => [s.date, s]));
  const total = (data ?? []).reduce((a, s) => a + segmentsMs(s.segments), 0);
  const partnerOptions = useMemo(() => active.filter((u) => u.id !== userId).map((u) => u.name), [active, userId]);
  const locationOptions = useMemo(
    () => Array.from(new Set((data ?? []).map((s) => s.location).filter(Boolean))),
    [data]
  );

  async function confirmDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteShift(toDelete.id);
      toast('Turno eliminado');
      setToDelete(null);
      void reload(true);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  if (loadingTeam && !active.length) return <Spinner />;
  if (!active.length)
    return <Empty icon={<UserRound className="h-7 w-7" />} title="No hay empleados" text="Da de alta trabajadores en Plantilla." />;

  return (
    <div className="space-y-4 p-4">
      <select
        value={userId}
        onChange={(e) => setUserId(Number(e.target.value))}
        className={`${inputClass} select-arrow font-semibold`}
        aria-label="Empleado"
      >
        {active.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name} {u.role === 'boss' ? '(encargado)' : ''}
          </option>
        ))}
      </select>

      <WeekNav monday={monday} onChange={setMonday} />

      <div className="grid grid-cols-2 gap-2">
        <StatTile label="Horas asignadas" value={fmtDuration(total)} tone="brand" />
        <StatTile label="Días con turno" value={`${data?.length ?? 0} / 7`} />
      </div>

      <Button
        variant="secondary"
        className="w-full"
        icon={<ClipboardList className="h-5 w-5" />}
        onClick={() => setImportOpen(true)}
        disabled={!employee}
      >
        Pegar horario
      </Button>

      <ErrorBox message={error} />
      {loading && !data ? (
        <Spinner />
      ) : (
        <div className="space-y-2.5">
          {weekDates(monday).map((d) => {
            const s = byDate.get(d) ?? null;
            return (
              <ShiftDayCard
                key={d}
                date={d}
                shift={s}
                onEdit={() => setEditDate(d)}
                onDelete={s ? () => setToDelete(s) : undefined}
              />
            );
          })}
        </div>
      )}

      {employee && (
        <>
          <ShiftModal
            open={!!editDate}
            onClose={() => setEditDate(null)}
            userId={employee.id}
            employeeName={employee.name}
            date={editDate ?? monday}
            shift={editDate ? byDate.get(editDate) ?? null : null}
            partnerOptions={partnerOptions}
            locationOptions={locationOptions}
            onSaved={() => void reload(true)}
          />
          <ImportModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            userId={employee.id}
            employeeName={employee.name}
            monday={monday}
            onSaved={() => void reload(true)}
          />
        </>
      )}

      <ConfirmModal
        open={!!toDelete}
        title="Eliminar turno"
        message={
          toDelete ? (
            <>
              ¿Eliminar el turno de <strong>{employee?.name}</strong> del <strong>{fmtDayLong(toDelete.date)}</strong>? El día quedará
              como libre.
            </>
          ) : null
        }
        confirmText="Eliminar"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}
