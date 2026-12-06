import { Capacitor } from '@capacitor/core';
import { getItem, setItem } from './lib/storage';

/**
 * Configuración centralizada de CronoWork.
 *
 * Orden de prioridad para la URL del servidor:
 *   1. La que el usuario configura con el engranaje del login (se guarda en el móvil).
 *   2. VITE_API_URL definida al compilar (client/.env).
 *   3. En web: el mismo origen desde el que se sirve la app (el contenedor sirve web + API).
 */
export const APP_NAME = 'CronoWork';
export const IS_NATIVE = Capacitor.isNativePlatform();
const ENV_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || '';

export function normalizeUrl(url: string): string {
  let u = url.trim().replace(/\/+$/, '');
  if (u && !/^https?:\/\//i.test(u)) u = `http://${u}`;
  return u.replace(/\/api$/i, '');
}

export function getServerUrl(): string {
  const saved = getItem('serverUrl');
  if (saved) return saved;
  if (ENV_URL) return normalizeUrl(ENV_URL);
  if (!IS_NATIVE && typeof window !== 'undefined') return window.location.origin;
  return '';
}

export function setServerUrl(url: string | null) {
  setItem('serverUrl', url ? normalizeUrl(url) : null);
}

export function hasServerUrl(): boolean {
  return !!getServerUrl();
}

export function apiBase(): string {
  return `${getServerUrl()}/api`;
}

/** Comprueba que una URL responde como servidor CronoWork */
export async function testServer(url: string): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    const res = await fetch(`${normalizeUrl(url)}/api/health`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return false;
    const data = await res.json();
    return data?.app === 'CronoWork';
  } catch {
    return false;
  }
}
