import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setApiToken, setUnauthorizedHandler } from '../lib/api';
import { getItem, getVolatileToken, setItem, setVolatileToken } from '../lib/storage';
import { stopRealtime } from '../lib/realtime';
import { hasServerUrl } from '../config';
import type { User } from '../types';

interface AuthState {
  ready: boolean;
  user: User | null;
  token: string | null;
  login: (username: string, password: string, remember: boolean) => Promise<void>;
  logout: () => void;
  replaceToken: (token: string, user?: User) => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [remembered, setRemembered] = useState(false);

  const logout = useCallback(() => {
    setItem('token', null);
    setItem('user', null);
    setVolatileToken(null);
    setApiToken(null);
    stopRealtime();
    setToken(null);
    setUser(null);
  }, []);

  // Restaurar sesión al arrancar (token guardado con "Mantener sesión iniciada")
  useEffect(() => {
    setUnauthorizedHandler(logout);
    const saved = getItem('token');
    const t = saved || getVolatileToken();
    if (!t || !hasServerUrl()) {
      setReady(true);
      return;
    }
    setRemembered(!!saved);
    setApiToken(t);
    // Mostramos el usuario cacheado al instante y validamos contra el servidor
    const cached = getItem('user');
    if (cached) {
      try {
        setUser(JSON.parse(cached));
        setToken(t);
      } catch {
        /* caché corrupta */
      }
    }
    api
      .me()
      .then(({ user }) => {
        setUser(user);
        setToken(t);
        if (saved) setItem('user', JSON.stringify(user));
      })
      .catch((e) => {
        // Sin conexión: si había usuario en caché, seguimos (la app reintentará)
        if (e.status === 401 || !cached) logout();
      })
      .finally(() => setReady(true));
  }, [logout]);

  const login = useCallback(async (username: string, password: string, remember: boolean) => {
    const res = await api.login(username.trim(), password, remember);
    setApiToken(res.token);
    setItem('lastUsername', username.trim());
    if (remember) {
      setItem('token', res.token);
      setItem('user', JSON.stringify(res.user));
      setVolatileToken(null);
    } else {
      setItem('token', null);
      setItem('user', null);
      setVolatileToken(res.token);
    }
    setRemembered(remember);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const replaceToken = useCallback(
    (t: string, u?: User) => {
      setApiToken(t);
      if (remembered) setItem('token', t);
      else setVolatileToken(t);
      setToken(t);
      if (u) {
        setUser(u);
        if (remembered) setItem('user', JSON.stringify(u));
      }
    },
    [remembered]
  );

  return <Ctx.Provider value={{ ready, user, token, login, logout, replaceToken }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth fuera de AuthProvider');
  return v;
}
