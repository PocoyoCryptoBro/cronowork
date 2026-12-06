import { useEffect, useState } from 'react';
import { CalendarOff, Coffee, Lock, LogIn, LogOut, MapPin, Play, Users } from 'lucide-react';
import { Button, ConfirmModal, Field, Input, Modal, Spinner, StatusBadge, ErrorBox, toast, cn } from '../../components/ui';
import { ProgressBar } from '../../components/common';
import { api } from '../../lib/api';
import { fmtClock, fmtDayLong, fmtDuration, fmtTime, todayISO } from '../../lib/dates';
import { serverNow, syncServerTime, useNow, useRealtime } from '../../lib/hooks';
import { haptic } from '../../lib/native';
import { useAuth } from '../../context/AuthContext';
import type { ClockStatus } from '../../types';

export function ClockTab() {
  const { user } = useAuth();
  const [st, setSt] = useState<ClockStatus | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [loadedDay, setLoadedDay] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [inOpen, setInOpen] = useState(false);
  const [outOpen, setOutOpen] = useState(false);
  const [loc, setLoc] = useState('');
  const [partner, setPartner] = useState('');
  const now = useNow(1000);

  function apply(s: ClockStatus) {
    syncServerTime(s.serverNow);
    setSt(s);
    setFetchedAt(s.serverNow);
    setLoadedDay(todayISO());
  }

  async function load() {
    try {
      apply(await api.status());
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // Sincronización: si ficha desde otro móvil o el jefe corrige, se actualiza solo
  useRealtime(['clock', 'shift', 'resume', 'connected'], (data, ev) => {
    if (ev === 'clock' && data?.userId !== user?.id) return;
    if (ev === 'clock' && data?.status) apply(data.status);
    else void load();
  });

  // Cambio de día con la app abierta
  useEffect(() => {
    if (todayISO() !== loadedDay) {
      setLoadedDay(todayISO());
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, loadedDay]);

  if (!st) return error ? <div className="p-4"><ErrorBox message={error} /></div> : <Spinner />;

  const elapsed = Math.max(0, now - fetchedAt);
  const running = st.status === 'working';
  const sessionWorked = (st.session?.workedMs ?? 0) + (running ? elapsed : 0);
  const todayWorked = st.todayWorkedMs + (running ? elapsed : 0);
  const openPause = st.session?.pauses.find((p) => !p.endAt);
  const pauseElapsed = openPause ? now - openPause.startAt : 0;
  const shift = st.todayShift;

  async function act(kind: 'in' | 'pause' | 'resume' | 'out') {
    setBusy(kind);
    try {
      let res: ClockStatus;
      if (kind === 'in') res = await api.clockIn(loc, partner);
      else if (kind === 'pause') res = await api.pause();
      else if (kind === 'resume') res = await api.resume();
      else res = await api.clockOut();
      apply(res);
      void haptic(kind === 'in' ? 'in' : kind === 'out' ? 'out' : 'pause');
      toast(
        kind === 'in'
          ? `Entrada fichada a las ${fmtTime(serverNow())}`
          : kind === 'pause'
            ? 'Pausa iniciada'
            : kind === 'resume'
              ? 'Trabajo reanudado'
              : `Salida fichada · ${fmtDuration(res.todayWorkedMs)} hoy`
      );
      setInOpen(false);
      setOutOpen(false);
    } catch (e: any) {
      void haptic('error');
      toast(e.message, 'error');
      void load();
    } finally {
      setBusy(null);
    }
  }

  function openIn() {
    setLoc(shift?.location ?? '');
    setPartner(shift?.partner ?? '');
    setInOpen(true);
  }

  const nowDate = new Date(now);

  return (
    <div className="space-y-4 p-4">
      {/* Reloj en vivo */}
      <div className="flex flex-col items-center pt-2 text-center">
        <StatusBadge status={st.status} />
        <div className="tabular mt-3 text-6xl font-extrabold tracking-tight">
          {String(nowDate.getHours()).padStart(2, '0')}:{String(nowDate.getMinutes()).padStart(2, '0')}
          <span className="text-3xl text-slate-300 dark:text-slate-600">:{String(nowDate.getSeconds()).padStart(2, '0')}</span>
        </div>
        <div className="mt-1 text-sm text-slate-500">{fmtDayLong(todayISO())}</div>
      </div>

      {/* Turno asignado hoy */}
      <div className="rounded-3xl border border-slate-200/70 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-400">Turno asignado hoy</span>
          {shift && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Lock className="h-3 w-3" /> Asignado por el Jefe · Solo lectura
            </span>
          )}
        </div>
        {shift ? (
          <>
            <div className="flex flex-wrap gap-2">
              {shift.segments.map((s, i) => (
                <span key={i} className="tabular rounded-xl bg-brand-50 px-3 py-1.5 text-xl font-extrabold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                  {s.start} - {s.end}
                </span>
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
              {shift.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400" /> {shift.location}
                </span>
              )}
              {shift.partner && (
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-slate-400" /> con {shift.partner}
                </span>
              )}
              <span className="tabular font-semibold">{fmtDuration(st.assignedMs)} previstas</span>
            </div>
            {shift.notes && <p className="mt-2 text-sm italic text-slate-500">{shift.notes}</p>}
          </>
        ) : (
          <div className="flex items-center gap-3">
            <CalendarOff className="h-8 w-8 text-slate-300" />
            <div>
              <div className="font-bold">Día libre</div>
              <div className="text-sm text-slate-500">Puedes fichar igualmente si haces horas extra.</div>
            </div>
          </div>
        )}
      </div>

      {/* Cronómetro */}
      <div
        className={cn(
          'rounded-3xl p-5 text-center shadow-sm transition-colors',
          st.status === 'working' && 'bg-gradient-to-br from-emerald-500 to-emerald-700 text-white',
          st.status === 'paused' && 'bg-gradient-to-br from-amber-400 to-amber-600 text-white',
          st.status === 'off' && 'border border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900'
        )}
      >
        <div className={cn('text-xs font-bold uppercase tracking-wide', st.status === 'off' ? 'text-slate-400' : 'text-white/80')}>
          {st.status === 'off' ? 'Tiempo trabajado hoy' : st.status === 'paused' ? 'En pausa desde hace' : 'Jornada en curso'}
        </div>
        <div className="tabular mt-1 text-5xl font-extrabold">
          {st.status === 'paused' ? fmtClock(pauseElapsed) : fmtClock(st.status === 'off' ? todayWorked : sessionWorked)}
        </div>
        {st.session && (
          <div className="mt-1 text-sm text-white/85">
            Entrada {fmtTime(st.session.startAt)}
            {st.session.location && <> · {st.session.location}</>}
            {st.session.partner && <> · con {st.session.partner}</>}
            {st.status === 'paused' && <> · trabajado {fmtDuration(sessionWorked)}</>}
          </div>
        )}
      </div>

      {/* Acciones */}
      <div className="space-y-3">
        {st.status === 'off' ? (
          <Button variant="success" className="min-h-[64px] w-full text-lg" icon={<LogIn className="h-6 w-6" />} onClick={openIn}>
            Fichar Entrada
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {st.status === 'working' ? (
              <Button
                variant="warning"
                className="min-h-[64px]"
                loading={busy === 'pause'}
                icon={<Coffee className="h-5 w-5" />}
                onClick={() => act('pause')}
              >
                Iniciar Pausa
              </Button>
            ) : (
              <Button
                variant="success"
                className="min-h-[64px]"
                loading={busy === 'resume'}
                icon={<Play className="h-5 w-5" />}
                onClick={() => act('resume')}
              >
                Reanudar
              </Button>
            )}
            <Button variant="danger" className="min-h-[64px]" icon={<LogOut className="h-5 w-5" />} onClick={() => setOutOpen(true)}>
              Fichar Salida
            </Button>
          </div>
        )}
      </div>

      {/* Progreso del día */}
      <div className="rounded-3xl border border-slate-200/70 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-end justify-between">
          <span className="text-sm font-semibold">Progreso de hoy</span>
          <span className="tabular text-sm text-slate-500">
            <strong className="text-slate-900 dark:text-white">{fmtDuration(todayWorked)}</strong> / {fmtDuration(st.assignedMs)}
          </span>
        </div>
        <ProgressBar value={todayWorked} max={st.assignedMs} />
        {st.todaySessions.length > 0 && (
          <div className="mt-3 space-y-1 text-sm text-slate-500">
            {st.todaySessions.map((s) => (
              <div key={s.id} className="tabular flex justify-between">
                <span>
                  {fmtTime(s.startAt)} → {s.endAt ? fmtTime(s.endAt) : 'ahora'}
                </span>
                <span>
                  {s.pauseMs > 0 && <span className="mr-2 text-amber-600">pausa {fmtDuration(s.pauseMs)}</span>}
                  {fmtDuration(s.id === st.session?.id ? sessionWorked : s.workedMs)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Hoja de entrada */}
      <Modal
        open={inOpen}
        onClose={() => setInOpen(false)}
        title="Fichar entrada"
        footer={
          <Button variant="success" className="w-full" loading={busy === 'in'} icon={<LogIn className="h-5 w-5" />} onClick={() => act('in')}>
            Confirmar entrada · {fmtTime(now)}
          </Button>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-500">
            {shift ? 'Datos tomados de tu turno de hoy. Puedes cambiarlos si hace falta.' : 'No tienes turno hoy: se registrará como horas extra.'}
          </p>
          <Field label="Ubicación">
            <Input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Ej.: Tudelilla" />
          </Field>
          <Field label="Compañero">
            <Input value={partner} onChange={(e) => setPartner(e.target.value)} placeholder="Ej.: Carlos" />
          </Field>
        </div>
      </Modal>

      <ConfirmModal
        open={outOpen}
        title="Fichar salida"
        message={
          <>
            Vas a terminar tu jornada con <strong className="tabular">{fmtDuration(todayWorked)}</strong> trabajadas hoy
            {st.assignedMs > 0 && <> de {fmtDuration(st.assignedMs)} asignadas</>}. ¿Confirmas la salida?
          </>
        }
        confirmText="Fichar salida"
        variant="danger"
        loading={busy === 'out'}
        onConfirm={() => act('out')}
        onClose={() => setOutOpen(false)}
      />
    </div>
  );
}
