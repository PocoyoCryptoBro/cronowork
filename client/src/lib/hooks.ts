import { useEffect, useRef, useState } from 'react';
import { onEvent } from './realtime';

/**
 * Diferencia entre el reloj del servidor y el del móvil.
 * Así el cronómetro es exacto aunque el teléfono tenga la hora desajustada.
 */
let serverOffset = 0;
export function syncServerTime(serverNow: number) {
  serverOffset = serverNow - Date.now();
}
export function serverNow() {
  return Date.now() + serverOffset;
}

/** Fuerza un re-render cada `ms` milisegundos y devuelve la hora "de servidor" */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Ejecuta `fn` cuando llega uno de los eventos indicados (incluye 'resume' al volver a la app) */
export function useRealtime(events: string[], fn: (data: any, event: string) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  const key = events.join(',');
  useEffect(() => {
    const offs = key.split(',').map((e) => onEvent(e, (d) => ref.current(d, e)));
    return () => offs.forEach((o) => o());
  }, [key]);
}

/** Carga asíncrona simple con estado de carga y error */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const reload = async (silent = false) => {
    const my = ++seq.current;
    if (!silent) setLoading(true);
    try {
      const d = await fnRef.current();
      if (my === seq.current) {
        setData(d);
        setError(null);
      }
    } catch (e: any) {
      if (my === seq.current) setError(e?.message || 'Error');
    } finally {
      if (my === seq.current) setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, setData, loading, error, reload };
}
