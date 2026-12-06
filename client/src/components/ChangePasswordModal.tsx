import { useEffect, useState } from 'react';
import { Button, ErrorBox, Field, Input, Modal, toast } from './ui';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { replaceToken } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCurrent('');
      setNext('');
      setRepeat('');
      setError(null);
    }
  }, [open]);

  async function submit() {
    if (next.length < 4) return setError('La nueva contraseña debe tener al menos 4 caracteres');
    if (next !== repeat) return setError('Las contraseñas no coinciden');
    setLoading(true);
    setError(null);
    try {
      const res = await api.changePassword(current, next);
      replaceToken(res.token, res.user);
      toast('Contraseña actualizada');
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cambiar mi contraseña"
      footer={
        <Button className="w-full" loading={loading} onClick={submit}>
          Guardar contraseña
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Contraseña actual">
          <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </Field>
        <Field label="Nueva contraseña">
          <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label="Repite la nueva contraseña">
          <Input type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" />
        </Field>
        <ErrorBox message={error} />
      </div>
    </Modal>
  );
}
