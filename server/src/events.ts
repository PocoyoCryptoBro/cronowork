import type { Response } from 'express';

interface Client {
  id: number;
  userId: number;
  role: 'boss' | 'employee';
  res: Response;
}

let nextId = 1;
const clients = new Map<number, Client>();

export function addClient(userId: number, role: 'boss' | 'employee', res: Response): number {
  const id = nextId++;
  clients.set(id, { id, userId, role, res });
  return id;
}

export function removeClient(id: number) {
  clients.delete(id);
}

function write(c: Client, event: string, data: unknown) {
  try {
    c.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    clients.delete(c.id);
  }
}

/** Envía un evento a usuarios concretos y, opcionalmente, a todos los jefes */
export function emit(event: string, data: unknown, opts: { userIds?: number[]; bosses?: boolean }) {
  const ids = new Set(opts.userIds ?? []);
  for (const c of clients.values()) {
    if (ids.has(c.userId) || (opts.bosses && c.role === 'boss')) write(c, event, data);
  }
}

/** Cierra las conexiones de un usuario (p. ej. al desactivarlo) */
export function kickUser(userId: number) {
  for (const c of clients.values()) {
    if (c.userId === userId) {
      write(c, 'logout', {});
      c.res.end();
      clients.delete(c.id);
    }
  }
}

// Latido para que proxies (NPM, Caddy, Traefik) no corten la conexión
setInterval(() => {
  for (const c of clients.values()) {
    try {
      c.res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      clients.delete(c.id);
    }
  }
}, 25_000).unref();
