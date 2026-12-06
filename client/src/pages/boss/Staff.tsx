import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Pencil, ShieldCheck, UserPlus, UserRound } from 'lucide-react';
import { Badge, Button, Empty, ErrorBox, Field, Input, Modal, Segmented, Spinner, cn, toast } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useTeam } from './useTeam';
import type { Role, User } from '../../types';

export function Staff() {
  const { user: me } = useAuth();
  const { users, loading, error, reload } = useTeam();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const activeCount = users.filter((u) => u.active).length;

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold">Plantilla</h2>
          <p className="text-sm text-slate-500">
            {activeCount} activo(s) · {users.length} en total
          </p>
        </div>
        <Button icon={<UserPlus className="h-5 w-5" />} onClick={() => setCreating(true)}>
          Alta
        </Button>
      </div>

      <ErrorBox message={error} />
      {loading && !users.length ? (
        <Spinner />
      ) : users.length === 0 ? (
        <Empty icon={<UserRound className="h-7 w-7" />} title="Sin usuarios" />
      ) : (
        <div className="space-y-2.5">
          {users.map((u) => (
            <button
              key={u.id}
              onClick={() => setEditing(u)}
              className={cn(
                'animate-fade flex w-full items-center gap-3 rounded-3xl border border-slate-200/70 bg-white p-3.5 text-left shadow-sm active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900',
                !u.active && 'opacity-60'
              )}
            >
              <div
                className={cn(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white',
                  u.role === 'boss' ? 'bg-brand-600' : 'bg-slate-400 dark:bg-slate-600'
                )}
              >
                {u.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">
                  {u.name} {u.id === me?.id && <span className="text-xs font-medium text-slate-400">(tú)</span>}
                </div>
                <div className="truncate text-sm text-slate-500">@{u.username}</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                {u.role === 'boss' ? (
                  <Badge tone="blue">
                    <ShieldCheck className="h-3 w-3" /> Encargado
                  </Badge>
                ) : (
                  <Badge tone="slate">Empleado</Badge>
                )}
                {!u.active && <Badge tone="rose">Inactivo</Badge>}
              </div>
              <Pencil className="h-4 w-4 shrink-0 text-slate-300" />
            </button>
          ))}
        </div>
      )}

      <CreateUserModal open={creating} onClose={() => setCreating(false)} onSaved={() => void reload(true)} />
      <EditUserModal user={editing} onClose={() => setEditing(null)} onSaved={() => void reload(true)} />
    </div>
  );
}

function PasswordInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="new-password"
        className="pr-12"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Ocultar' : 'Mostrar'}
        className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-slate-400"
      >
        {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
      </button>
    </div>
  );
}

function CreateUserModal({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('employee');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setUsername('');
      setPassword('');
      setRole('employee');
      setError(null);
    }
  }, [open]);

  // Sugerir usuario a partir del nombre
  function onName(v: string) {
    const suggested = username === '' || username === slug(name);
    setName(v);
    if (suggested) setUsername(slug(v));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api.createUser({ name, username, password, role });
      toast(`${name} dado de alta`);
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
      title="Alta de trabajador"
      footer={
        <Button className="w-full" loading={saving} onClick={save} icon={<UserPlus className="h-5 w-5" />}>
          Crear cuenta
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre visible">
          <Input value={name} onChange={(e) => onName(e.target.value)} placeholder="Ej.: Ana López" />
        </Field>
        <Field label="Usuario (para iniciar sesión)" hint="Letras, números, punto, guion o guion bajo">
          <Input value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Field>
        <Field label="Contraseña inicial" hint="Mínimo 4 caracteres. El trabajador podrá cambiarla después.">
          <PasswordInput value={password} onChange={setPassword} />
        </Field>
        <Field label="Rol">
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { value: 'employee', label: 'Empleado' },
              { value: 'boss', label: 'Encargado / Jefe' },
            ]}
          />
        </Field>
        <ErrorBox message={error} />
      </div>
    </Modal>
  );
}

function EditUserModal({ user, onClose, onSaved }: { user: User | null; onClose: () => void; onSaved: () => void }) {
  const { user: me, replaceToken } = useAuth();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<Role>('employee');
  const [active, setActive] = useState(true);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setUsername(user.username);
      setRole(user.role);
      setActive(user.active);
      setPassword('');
      setError(null);
    }
  }, [user]);

  if (!user) return null;
  const isSelf = user.id === me?.id;

  async function save() {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      const patch: Parameters<typeof api.updateUser>[1] = {};
      if (name !== user.name) patch.name = name;
      if (username.trim() !== user.username) patch.username = username.trim();
      if (role !== user.role) patch.role = role;
      if (active !== user.active) patch.active = active;
      if (password) patch.password = password;
      if (Object.keys(patch).length === 0) return onClose();
      const res = await api.updateUser(user.id, patch);
      if (res.token) replaceToken(res.token, res.user);
      toast(password ? `Contraseña de ${res.user.name} restablecida` : 'Cambios guardados');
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
      open={!!user}
      onClose={onClose}
      title={`Editar · ${user.name}`}
      footer={
        <Button className="w-full" loading={saving} onClick={save}>
          Guardar cambios
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Usuario (para iniciar sesión)">
          <Input value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </Field>
        <Field label="Nombre visible">
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Rol">
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { value: 'employee', label: 'Empleado' },
              { value: 'boss', label: 'Encargado / Jefe' },
            ]}
          />
        </Field>

        <label
          className={cn(
            'flex min-h-[56px] items-center justify-between rounded-2xl bg-slate-50 px-4 dark:bg-slate-800/60',
            isSelf && 'opacity-50'
          )}
        >
          <div>
            <div className="font-semibold">Cuenta activa</div>
            <div className="text-xs text-slate-500">
              {isSelf ? 'No puedes desactivar tu propia cuenta' : 'Si la desactivas no podrá iniciar sesión ni fichar'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={active}
            disabled={isSelf}
            onChange={(e) => setActive(e.target.checked)}
            className="h-6 w-6 accent-brand-600"
          />
        </label>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="mb-2 flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-200">
            <KeyRound className="h-4 w-4" /> Restablecer contraseña
          </div>
          <PasswordInput value={password} onChange={setPassword} placeholder="Nueva contraseña (vacío = no cambiar)" />
          <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300/80">
            {isSelf ? 'Cambiarás tu propia contraseña.' : 'Se cerrará su sesión en todos sus dispositivos.'}
          </p>
        </div>
        <ErrorBox message={error} />
      </div>
    </Modal>
  );
}

function slug(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 32);
}
