import { useEffect, useState } from 'react';
import { MapPin, Plus, Trash2, Users } from 'lucide-react';
import { Button, ErrorBox, Field, Input, Modal, inputClass, toast } from './ui';
import { api } from '../lib/api';
import { fmtDayLong, fmtDuration, isValidTime, segmentsMs } from '../lib/dates';
import { haptic } from '../lib/native';
import type { Segment, Shift } from '../types';

export function ShiftModal({
  open,
  onClose,
  userId,
  employeeName,
  date,
  shift,
  partnerOptions,
  locationOptions,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  userId: number;
  employeeName: string;
  date: string;
  shift: Shift | null;
  partnerOptions: string[];
  locationOptions: string[];
  onSaved: () => void;
}) {
  const [segments, setSegments] = useState<Segment[]>([{ start: '09:00', end: '14:00' }]);
  const [location, setLocation] = useState('');
  const [partner, setPartner] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSegments(shift ? shift.segments.map((s) => ({ ...s })) : [{ start: '09:00', end: '14:00' }]);
    setLocation(shift?.location ?? '');
    setPartner(shift?.partner ?? '');
    setNotes(shift?.notes ?? '');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shift?.id, date]);

  const valid = segments.every((s) => isValidTime(s.start) && isValidTime(s.end));
  const total = valid ? segmentsMs(segments) : 0;

  function update(i: number, key: keyof Segment, value: string) {
    setSegments((prev) => prev.map((s, idx) => (idx === i ? { ...s, [key]: value } : s)));
  }

  function addSegment() {
    const last = segments[segments.length - 1];
    const startH = last ? Math.min(23, Number(last.end.slice(0, 2)) + 3) : 9;
    const start = `${String(startH).padStart(2, '0')}:00`;
    const end = `${String(Math.min(23, startH + 3)).padStart(2, '0')}:00`;
    setSegments((prev) => [...prev, { start, end }]);
  }

  async function save() {
    if (!valid) return setError('Revisa las horas: formato HH:MM');
    setSaving(true);
    setError(null);
    try {
      await api.saveShift({ userId, date, segments, location, partner, notes });
      void haptic('tap');
      toast(shift ? 'Turno actualizado' : 'Turno asignado');
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={shift ? 'Editar turno' : 'Asignar turno'}
      footer={
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="text-xs text-slate-400">Total previsto</div>
            <div className="tabular text-lg font-bold">{fmtDuration(total)}</div>
          </div>
          <Button className="flex-[2]" loading={saving} onClick={save}>
            Guardar turno
          </Button>
        </div>
      }
    >
      <p className="mb-4 text-sm text-slate-500">
        <span className="font-semibold text-slate-700 dark:text-slate-200">{employeeName}</span> · {fmtDayLong(date)}
      </p>

      <div className="space-y-3">
        <span className="block text-sm font-medium text-slate-600 dark:text-slate-300">
          Tramos horarios {segments.length > 1 && <span className="text-brand-600">(turno partido)</span>}
        </span>
        {segments.map((s, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="time"
              value={s.start}
              onChange={(e) => update(i, 'start', e.target.value)}
              className={`${inputClass} tabular flex-1 text-center`}
              aria-label={`Inicio tramo ${i + 1}`}
            />
            <span className="text-slate-400">–</span>
            <input
              type="time"
              value={s.end}
              onChange={(e) => update(i, 'end', e.target.value)}
              className={`${inputClass} tabular flex-1 text-center`}
              aria-label={`Fin tramo ${i + 1}`}
            />
            <button
              onClick={() => setSegments((prev) => prev.filter((_, idx) => idx !== i))}
              disabled={segments.length === 1}
              aria-label="Quitar tramo"
              className="flex h-[52px] w-11 shrink-0 items-center justify-center rounded-2xl text-rose-500 active:bg-rose-50 disabled:opacity-30 dark:active:bg-rose-500/10"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {segments.length < 4 && (
          <button
            onClick={addSegment}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 text-sm font-semibold text-slate-500 active:bg-slate-50 dark:border-slate-700 dark:active:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> Añadir tramo horario
          </button>
        )}
      </div>

      <div className="mt-5 space-y-4">
        <Field label="Ubicación">
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-10"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ej.: Tudelilla, Haro…"
              list="cw-locations"
            />
            <datalist id="cw-locations">
              {locationOptions.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </div>
        </Field>
        <Field label="Compañero">
          <div className="relative">
            <Users className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-10"
              value={partner}
              onChange={(e) => setPartner(e.target.value)}
              placeholder="Selecciona o escribe un nombre"
              list="cw-partners"
            />
            <datalist id="cw-partners">
              {partnerOptions.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
        </Field>
        <Field label="Notas (opcional)">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: abrir tienda, inventario…" />
        </Field>
        <ErrorBox message={error} />
      </div>
    </Modal>
  );
}
