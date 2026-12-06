import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Settings, User as UserIcon } from 'lucide-react';
import { Button, ErrorBox, Input, Modal } from '../components/ui';
import { Logo } from '../components/common';
import { ServerSettingsModal } from '../components/ServerSettingsModal';
import { useAuth } from '../context/AuthContext';
import { getItem } from '../lib/storage';
import { getServerUrl, hasServerUrl, IS_NATIVE } from '../config';
import { haptic } from '../lib/native';

export function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState(getItem('lastUsername') ?? '');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverOpen, setServerOpen] = useState(IS_NATIVE && !hasServerUrl());
  const [forgotOpen, setForgotOpen] = useState(false);
  const [, force] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!hasServerUrl()) {
      setServerOpen(true);
      return;
    }
    if (!username.trim() || !password) return setError('Introduce usuario y contraseña');
    setLoading(true);
    setError(null);
    try {
      await login(username, password, remember);
      void haptic('tap');
    } catch (err: any) {
      void haptic('error');
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const server = getServerUrl();

  return (
    <div className="pt-safe pb-safe relative flex min-h-full flex-col bg-gradient-to-b from-brand-50 to-slate-50 dark:from-slate-900 dark:to-slate-950">
      <button
        onClick={() => setServerOpen(true)}
        aria-label="Configurar servidor"
        title="Servidor"
        className="absolute right-3 top-[calc(var(--sat)+0.75rem)] flex h-11 w-11 items-center justify-center rounded-full text-slate-400 active:bg-white/70 dark:active:bg-slate-800"
      >
        <Settings className="h-5 w-5" />
      </button>

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center text-center">
            <Logo size="lg" />
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight">CronoWork</h1>
            <p className="mt-1 text-sm text-slate-500">Control horario y cuadrantes</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <Input
                className="pl-12"
                placeholder="Usuario"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-label="Usuario"
              />
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <Input
                className="pl-12 pr-12"
                type={show ? 'text' : 'password'}
                placeholder="Contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                aria-label="Contraseña"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
              >
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-5 w-5 rounded-md border-slate-300 accent-brand-600"
                />
                Mantener sesión iniciada
              </label>
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="min-h-[44px] text-sm font-semibold text-brand-600 dark:text-brand-400"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>

            <ErrorBox message={error} />

            <Button type="submit" className="w-full" loading={loading}>
              Iniciar Sesión
            </Button>
          </form>

          <p className="mt-8 truncate text-center text-xs text-slate-400">
            {server ? `Servidor: ${server.replace(/^https?:\/\//, '')}` : 'Sin servidor configurado · pulsa ⚙'}
          </p>
        </div>
      </div>

      <ServerSettingsModal
        open={serverOpen}
        onClose={() => {
          setServerOpen(false);
          force((n) => n + 1);
        }}
      />

      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="¿Olvidaste tu contraseña?">
        <div className="flex items-start gap-3 pb-2">
          <div className="rounded-2xl bg-brand-50 p-3 text-brand-600 dark:bg-brand-500/10">
            <KeyRound className="h-6 w-6" />
          </div>
          <p className="text-slate-600 dark:text-slate-300">
            Por seguridad, la contraseña solo la puede restablecer tu <strong>jefe o encargado</strong> desde su panel de{' '}
            <strong>Plantilla</strong>. Pídele que te asigne una nueva y podrás cambiarla después desde tu perfil.
          </p>
        </div>
      </Modal>
    </div>
  );
}
