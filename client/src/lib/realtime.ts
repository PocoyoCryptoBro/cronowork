import { apiBase } from '../config';

/**
 * Conexión en tiempo real con el servidor (Server-Sent Events).
 * Cualquier componente puede suscribirse a un evento con `onEvent`.
 * Eventos: 'shift', 'clock', 'users', 'logout', 'connected', 'disconnected'.
 */
type Handler = (data: any) => void;

const handlers = new Map<string, Set<Handler>>();
let source: EventSource | null = null;
let currentToken: string | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let connected = false;

function dispatch(event: string, data: unknown) {
  handlers.get(event)?.forEach((h) => {
    try {
      h(data);
    } catch (e) {
      console.error(e);
    }
  });
}

/** Emite un evento local (p. ej. 'resume' cuando la app vuelve a primer plano) */
export function emitLocal(event: string, data: unknown = {}) {
  dispatch(event, data);
}

export function onEvent(event: string, h: Handler): () => void {
  if (!handlers.has(event)) handlers.set(event, new Set());
  handlers.get(event)!.add(h);
  return () => handlers.get(event)?.delete(h);
}

export function isConnected() {
  return connected;
}

export function connectRealtime(token: string) {
  disconnectRealtime();
  currentToken = token;
  open();
}

function open() {
  if (!currentToken) return;
  const es = new EventSource(`${apiBase()}/events?token=${encodeURIComponent(currentToken)}`);
  source = es;

  es.addEventListener('hello', () => {
    connected = true;
    dispatch('connected', {});
  });
  for (const name of ['shift', 'clock', 'users', 'logout']) {
    es.addEventListener(name, (ev) => {
      let data: unknown = {};
      try {
        data = JSON.parse((ev as MessageEvent).data);
      } catch {
        /* sin datos */
      }
      dispatch(name, data);
    });
  }
  es.onerror = () => {
    if (connected) {
      connected = false;
      dispatch('disconnected', {});
    }
    // Si el navegador da la conexión por cerrada, reintentamos nosotros
    if (es.readyState === EventSource.CLOSED) {
      es.close();
      if (source === es) source = null;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        if (currentToken && !source) open();
      }, 4000);
    }
  };
}

/** Fuerza reconexión (p. ej. al volver la app a primer plano) */
export function reconnectRealtime() {
  if (currentToken) connectRealtime(currentToken);
}

export function disconnectRealtime() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  source?.close();
  source = null;
  if (connected) {
    connected = false;
    dispatch('disconnected', {});
  }
}

export function stopRealtime() {
  currentToken = null;
  disconnectRealtime();
}
