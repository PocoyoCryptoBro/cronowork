import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarCheck2, ClipboardPaste, MapPin, Users } from 'lucide-react';
import { Button, ErrorBox, Modal, cn, toast } from './ui';
import { api } from '../lib/api';
import { fmtDayShort, fmtDuration, fmtWeekRange } from '../lib/dates';
import { parseSchedule } from '../lib/parser';
import { haptic } from '../lib/native';

const EXAMPLE = `Lunes 9:30 - 20:30 Tudelilla con Carlos
Martes 11:00 - 14:00 - 17:00 - 20:00 Haro con Ana
Miércoles libre`;

export function ImportModal({
  open,
  onClose,
  userId,
  employeeName,
  monday,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  userId: number;
  employeeName: string;
  monday: string;
  onSaved: () => void;
}) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setText('');
      setError(null);
    }
  }, [open]);

  const parsed = useMemo(() => parseSchedule(text, monday), [text, monday]);
  const ok = parsed.filter((p) => !p.error);
  const bad = parsed.filter((p) => p.error);
  const total = ok.reduce((a, p) => a + p.totalMs, 0);

  async function paste() {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setText(t);
    } catch {
      toast('Mantén pulsado el cuadro de texto y elige "Pegar"', 'info');
    }
  }

  async function save() {
    if (ok.length === 0) return setError('No hay líneas válidas para importar');
    setSaving(true);
    setError(null);
    try {
      const res = await api.bulkShifts(
        userId,
        ok.map((p) => ({
          date: p.date!,
          segments: p.free ? null : p.segments,
          location: p.location,
          partner: p.partner,
        }))
      );
      void haptic('in');
      toast(`${res.saved} turno(s) guardado(s)${res.removed ? `, ${res.removed} día(s) libre(s)` : ''}`);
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
      title="Pegar horario"
      footer={
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="text-xs text-slate-400">{ok.length} día(s) · total</div>
            <div className="tabular text-lg font-bold">{fmtDuration(total)}</div>
          </div>
          <Button className="flex-[2]" loading={saving} disabled={ok.length === 0} onClick={save}>
            Guardar en servidor
          </Button>
        </div>
      }
    >
      <p className="mb-3 text-sm text-slate-500">
        Para <span className="font-semibold text-slate-700 dark:text-slate-200">{employeeName}</span>, semana del{' '}
        {fmtWeekRange(monday)}. Una línea por día.
      </p>

      <div className="relative">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={EXAMPLE}
          spellCheck={false}
          className="tabular w-full rounded-2xl border border-slate-200 bg-white p-4 font-mono text-[15px] leading-relaxed text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          onClick={paste}
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 active:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
        >
          <ClipboardPaste className="h-3.5 w-3.5" /> Pegar
        </button>
      </div>
      <p className="mt-1.5 text-xs text-slate-400">
        Formato: <code>Día HH:MM - HH:MM [- HH:MM - HH:MM] Ubicación con Compañero</code>. También acepta “libre”.
      </p>

      {parsed.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">Vista previa</div>
          {parsed.map((p) => (
            <div
              key={p.lineNo}
              className={cn(
                'rounded-2xl border p-3 text-sm',
                p.error
                  ? 'border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10'
                  : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60'
              )}
            >
              {p.error ? (
                <div className="flex items-start gap-2 text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-medium">Línea {p.lineNo}: {p.error}</div>
                    <div className="mt-0.5 truncate font-mono text-xs opacity-80">{p.raw}</div>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{fmtDayShort(p.date!)}</span>
                      <span className="tabular text-xs font-semibold text-slate-500">
                        {p.free ? 'Día libre' : fmtDuration(p.totalMs)}
                      </span>
                    </div>
                    {!p.free && (
                      <>
                        <div className="tabular mt-0.5 font-semibold text-brand-700 dark:text-brand-300">
                          {p.segments.map((s) => `${s.start}-${s.end}`).join('  ·  ')}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500">
                          {p.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {p.location}
                            </span>
                          )}
                          {p.partner && (
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              con {p.partner}
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          {bad.length > 0 && (
            <p className="text-xs text-rose-600">Las líneas con error no se guardarán.</p>
          )}
        </div>
      )}
      <div className="mt-3">
        <ErrorBox message={error} />
      </div>
    </Modal>
  );
}
