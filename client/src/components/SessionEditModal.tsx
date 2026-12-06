import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, ConfirmModal, ErrorBox, Field, Input, Modal, inputClass, toast } from './ui';
import { api } from '../lib/api';
import { fmtTime, todayISO } from '../lib/dates';
import type { User, WorkSession } from '../types';

/**
 * Corrección de fichajes por el jefe.
 * - session = null  -> crear fichaje manual (olvido de fichar)
 * - session != null -> editar / eliminar
 */
export function SessionEditModal({
  open,
  onClose,
  session,
  defaults,
  employees,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  session: WorkSession | null;
  defaults?: { userId?: number; date?: string; location?: string; partner?: string };
  employees: User[];
  onSaved: () => void;
}) {
  const [userId, setUserId] = useState<number>(0);
  const [date, setDate] = useState(todayISO());
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('14:00');
  const [pause, setPause] = useState<string>('');
  const [location, setLocation] = useState('');
  const [partner, setPartner] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (session) {
      setUserId(session.userId);
      setDate(session.date);
      setStart(fmtTime(session.startAt));
      setEnd(session.endAt ? fmtTime(session.endAt) : '');
      setPause(String(Math.round(session.pauseMs / 60000)));
      setLocation(session.location);
      setPartner(session.partner);
      setNote(session.note);
    } else {
      setUserId(defaults?.userId ?? employees[0]?.id ?? 0);
      setDate(defaults?.date ?? todayISO());
      setStart('09:00');
      setEnd('14:00');
      setPause('0');
      setLocation(defaults?.location ?? '');
      setPartner(defaults?.partner ?? '');
      setNote('');
    }
    // Solo al abrir: así no se reinicia el formulario mientras se escribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session]);

  async function save() {
    setSaving(true);
    setError(null);
    const payload = {
      userId,
      date,
      start,
      end,
      pauseMinutes: pause === '' ? null : Number(pause),
      location,
      partner,
      note,
    };
    try {
      if (session) await api.updateSession(session.id, payload);
      else await api.createSession(payload);
      toast(session ? 'Fichaje corregido' : 'Fichaje añadido');
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!session) return;
    setSaving(true);
    try {
      await api.deleteSession(session.id);
      toast('Fichaje eliminado');
      setConfirmDel(false);
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const ongoing = session && !session.endAt;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={session ? 'Corregir fichaje' : 'Añadir fichaje manual'}
        footer={
          <div className="flex gap-3">
            {session && (
              <Button variant="secondary" className="w-14 px-0 text-rose-600" onClick={() => setConfirmDel(true)} aria-label="Eliminar">
                <Trash2 className="h-5 w-5" />
              </Button>
            )}
            <Button className="flex-1" loading={saving} onClick={save}>
              Guardar
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {!session && (
            <Field label="Empleado">
              <select
                value={userId}
                onChange={(e) => setUserId(Number(e.target.value))}
                className={`${inputClass} select-arrow`}
              >
                {employees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Fecha">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Entrada">
              <Input type="time" className="tabular text-center" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Salida" hint={ongoing ? 'Vacío = sigue en curso' : undefined}>
              <Input type="time" className="tabular text-center" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
          <Field label="Pausa total (minutos)" hint={session ? 'Vacío = usar las pausas reales registradas' : undefined}>
            <Input type="number" inputMode="numeric" min={0} value={pause} onChange={(e) => setPause(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ubicación">
              <Input value={location} onChange={(e) => setLocation(e.target.value)} />
            </Field>
            <Field label="Compañero">
              <Input value={partner} onChange={(e) => setPartner(e.target.value)} />
            </Field>
          </div>
          <Field label="Motivo / nota">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: olvidó fichar la salida" />
          </Field>
          <ErrorBox message={error} />
        </div>
      </Modal>
      <ConfirmModal
        open={confirmDel}
        title="Eliminar fichaje"
        message="Se borrará este fichaje y sus pausas. Esta acción no se puede deshacer."
        confirmText="Eliminar"
        variant="danger"
        loading={saving}
        onConfirm={remove}
        onClose={() => setConfirmDel(false)}
      />
    </>
  );
}
