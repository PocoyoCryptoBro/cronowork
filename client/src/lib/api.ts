import { apiBase } from '../config';
import type {
  ClockStatus,
  HistoryResponse,
  LiveEntry,
  Segment,
  Shift,
  User,
  WorkSession,
} from '../types';

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setApiToken(t: string | null) {
  token = t;
}
export function getApiToken() {
  return token;
}
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${apiBase()}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('No se puede conectar con el servidor. Revisa la conexión o la URL del servidor.', 0);
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* respuesta sin JSON */
  }
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login')) onUnauthorized?.();
    throw new ApiError(data?.error || `Error ${res.status}`, res.status);
  }
  return data as T;
}

const q = (o: Record<string, string | number | undefined>) =>
  '?' +
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');

export interface ShiftPayload {
  userId: number;
  date: string;
  segments: Segment[];
  location: string;
  partner: string;
  notes?: string;
}

export interface SessionPayload {
  userId?: number;
  date: string;
  start: string;
  end: string;
  pauseMinutes: number | '' | null;
  location: string;
  partner: string;
  note?: string;
}

export const api = {
  // Auth
  login: (username: string, password: string, remember: boolean) =>
    request<{ token: string; user: User }>('POST', '/auth/login', { username, password, remember }),
  me: () => request<{ user: User }>('GET', '/auth/me'),
  changePassword: (current: string, next: string) =>
    request<{ token: string; user: User }>('POST', '/auth/change-password', { current, next }),

  // Fichaje
  status: () => request<ClockStatus>('GET', '/clock/status'),
  clockIn: (location?: string, partner?: string) => request<ClockStatus>('POST', '/clock/in', { location, partner }),
  pause: () => request<ClockStatus>('POST', '/clock/pause'),
  resume: () => request<ClockStatus>('POST', '/clock/resume'),
  clockOut: () => request<ClockStatus>('POST', '/clock/out'),

  // Turnos
  shifts: (from: string, to: string, userId?: number) =>
    request<{ shifts: Shift[] }>('GET', `/shifts${q({ from, to, userId })}`),
  shiftChanges: (since: number) => request<{ shifts: Shift[]; serverNow: number }>('GET', `/shifts/changes${q({ since })}`),
  saveShift: (p: ShiftPayload) => request<{ shift: Shift }>('PUT', '/shifts', p),
  deleteShift: (id: number) => request<{ ok: true }>('DELETE', `/shifts/${id}`),
  bulkShifts: (userId: number, items: { date: string; segments: Segment[] | null; location: string; partner: string }[]) =>
    request<{ saved: number; removed: number }>('POST', '/shifts/bulk', { userId, items }),

  // Historial y supervisión
  history: (month: string, userId?: number | 'all') =>
    request<HistoryResponse>('GET', `/history${q({ month, userId })}`),
  historyRange: (from: string, to: string, userId?: number | 'all') =>
    request<HistoryResponse>('GET', `/history${q({ from, to, userId })}`),
  live: () => request<{ serverNow: number; users: LiveEntry[] }>('GET', '/live'),
  createSession: (p: SessionPayload) => request<{ session: WorkSession }>('POST', '/sessions', p),
  updateSession: (id: number, p: SessionPayload) => request<{ session: WorkSession }>('PUT', `/sessions/${id}`, p),
  deleteSession: (id: number) => request<{ ok: true }>('DELETE', `/sessions/${id}`),

  // Plantilla
  users: () => request<{ users: User[] }>('GET', '/users'),
  createUser: (p: { username: string; name: string; password: string; role: 'boss' | 'employee' }) =>
    request<{ user: User }>('POST', '/users', p),
  updateUser: (id: number, p: Partial<{ name: string; username: string; role: 'boss' | 'employee'; active: boolean; password: string }>) =>
    request<{ user: User; token?: string }>('PATCH', `/users/${id}`, p),
};
