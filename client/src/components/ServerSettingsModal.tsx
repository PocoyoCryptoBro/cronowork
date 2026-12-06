import { useEffect, useState } from 'react';
import { Server, Wifi, WifiOff } from 'lucide-react';
import { Button, ErrorBox, Field, Input, Modal, toast } from './ui';
import { getServerUrl, IS_NATIVE, normalizeUrl, setServerUrl, testServer } from '../config';

export function ServerSettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [url, setUrl] = useState('');
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setUrl(getServerUrl());
      setResult(null);
      setError(null);
    }
  }, [open]);

  async function check() {
    if (!url.trim()) return setError('Escribe la dirección del servidor');
    setError(null);
    setTesting(true);
    const ok = await testServer(url);
    setTesting(false);
    setResult(ok);
    if (!ok) setError('No responde un servidor CronoWork en esa dirección');
    return ok;
  }

  async function save() {
    if (!url.trim()) {
      if (IS_NATIVE) return setError('En la app Android es obligatorio indicar el servidor');
      setServerUrl(null);
      toast('Se usará el servidor de esta web');
      return onClose();
    }
    const ok = result === true || (await check());
    if (!ok) return;
    setServerUrl(normalizeUrl(url));
    toast('Servidor guardado');
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Servidor"
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" loading={testing} onClick={check} icon={<Wifi className="h-5 w-5" />}>
            Probar
          </Button>
          <Button onClick={save}>Guardar</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl bg-brand-50 p-3 text-sm text-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
          <Server className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Dirección de tu servidor CronoWork. Puede ser un dominio, una IP local o una IP de Tailscale.
            {!IS_NATIVE && ' En la web, déjalo vacío para usar este mismo servidor.'}
          </p>
        </div>
        <Field label="URL del servidor" hint="Ej.: https://fichaje.tudominio.com · http://192.168.1.50:3000 · http://100.x.y.z:3000">
          <Input
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setResult(null);
            }}
            placeholder="https://fichaje.tudominio.com"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </Field>
        {result === true && (
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Wifi className="h-4 w-4" /> Conexión correcta con CronoWork
          </div>
        )}
        {result === false && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <WifiOff className="h-4 w-4" /> Comprueba la URL, el puerto y que estás en la misma red / Tailscale.
          </div>
        )}
        <ErrorBox message={error} />
      </div>
    </Modal>
  );
}
