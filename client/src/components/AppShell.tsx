import { useEffect, useState, type ReactNode } from 'react';
import { KeyRound, LogOut } from 'lucide-react';
import { App as CapApp } from '@capacitor/app';
import { Logo } from './common';
import { ConfirmModal, IconButton, cn } from './ui';
import { ChangePasswordModal } from './ChangePasswordModal';
import { useAuth } from '../context/AuthContext';
import { connectRealtime, emitLocal, onEvent, reconnectRealtime } from '../lib/realtime';
import { api } from '../lib/api';
import { ensureNotificationPermission, notify } from '../lib/native';
import { fmtDayShort, fmtSegments } from '../lib/dates';
import { getItem, setItem } from '../lib/storage';
import { IS_NATIVE } from '../config';
import type { Shift } from '../types';

export interface TabDef {
  id: string;
  label: string;
  icon: ReactNode;
  render: () => ReactNode;
}

export function AppShell({ tabs }: { tabs: TabDef[] }) {
  const { user, token, logout } = useAuth();
  const [tab, setTab] = useState(tabs[0].id);
  const [online, setOnline] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  // Tiempo real + avisos
  useEffect(() => {
    if (!token || !user) return;
    connectRealtime(token);
    const offs = [
      onEvent('connected', () => setOnline(true)),
      onEvent('disconnected', () => setOnline(false)),
      onEvent('logout', () => logout()),
      onEvent('shift', (d: { action: string; shift?: Shift; count?: number; userId?: number }) => {
        if (user.role !== 'employee') return;
        if (d.action === 'upsert' && d.shift) {
          void notify('Turno actualizado', `${fmtDayShort(d.shift.date)}: ${fmtSegments(d.shift.segments)}${d.shift.location ? ` · ${d.shift.location}` : ''}`);
        } else if (d.action === 'delete' && d.shift) {
          void notify('Turno eliminado', `${fmtDayShort(d.shift.date)} queda como día libre`);
        } else if (d.action === 'bulk') {
          void notify('Cuadrante actualizado', 'El jefe ha publicado nuevos turnos. Revisa Mi Cuadrante.');
        }
        setItem('lastShiftSeen', String(Date.now()));
      }),
    ];
    return () => offs.forEach((o) => o());
  }, [token, user, logout]);

  // Al abrir la app: avisar de turnos cambiados mientras estaba cerrada
  useEffect(() => {
    if (!user || user.role !== 'employee') return;
    void ensureNotificationPermission();
    const check = async () => {
      const since = Number(getItem('lastShiftSeen') || 0);
      try {
        const res = await api.shiftChanges(since);
        if (since > 0 && res.shifts.length > 0) {
          const first = res.shifts[0];
          void notify(
            res.shifts.length === 1 ? 'Turno nuevo o modificado' : `${res.shifts.length} turnos nuevos o modificados`,
            res.shifts.length === 1 ? `${fmtDayShort(first.date)}: ${fmtSegments(first.segments)}` : 'Revisa tu cuadrante'
          );
        }
        setItem('lastShiftSeen', String(res.serverNow));
      } catch {
        /* sin conexión */
      }
    };
    void check();
    const off = onEvent('resume', () => void check());
    return off;
  }, [user]);

  // Volver a primer plano: reconectar y refrescar todo
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        reconnectRealtime();
        emitLocal('resume');
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    let remove: (() => void) | undefined;
    if (IS_NATIVE) {
      CapApp.addListener('resume', () => {
        reconnectRealtime();
        emitLocal('resume');
      }).then((h) => (remove = () => void h.remove()));
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      remove?.();
    };
  }, []);

  const current = tabs.find((t) => t.id === tab) ?? tabs[0];

  return (
    <div className="flex h-full flex-col">
      <header className="pt-safe sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-3">
          <Logo />
          <span
            className={cn('ml-1 h-2 w-2 rounded-full', online ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600')}
            title={online ? 'Conectado en tiempo real' : 'Sin conexión en tiempo real'}
          />
          <div className="ml-auto flex items-center">
            <div className="mr-1 hidden text-right text-xs leading-tight min-[380px]:block">
              <div className="max-w-[110px] truncate font-semibold">{user?.name}</div>
              <div className="text-slate-400">{user?.role === 'boss' ? 'Encargado' : 'Empleado'}</div>
            </div>
            <IconButton label="Cambiar contraseña" onClick={() => setPwOpen(true)}>
              <KeyRound className="h-5 w-5" />
            </IconButton>
            <IconButton label="Cerrar sesión" onClick={() => setLogoutOpen(true)}>
              <LogOut className="h-5 w-5" />
            </IconButton>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overscroll-contain">
        <div key={current.id} className="animate-fade mx-auto max-w-2xl pb-28">
          {current.render()}
        </div>
      </main>

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/95 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-2xl">
          {tabs.map((t) => {
            const activeTab = t.id === current.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  'flex min-h-[64px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition',
                  activeTab ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                    activeTab && 'bg-brand-100 dark:bg-brand-500/20'
                  )}
                >
                  {t.icon}
                </span>
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
      <ConfirmModal
        open={logoutOpen}
        title="Cerrar sesión"
        message="Tendrás que volver a introducir tu usuario y contraseña."
        confirmText="Cerrar sesión"
        variant="danger"
        onConfirm={() => {
          setLogoutOpen(false);
          logout();
        }}
        onClose={() => setLogoutOpen(false)}
      />
    </div>
  );
}
