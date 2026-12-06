import { Preferences } from '@capacitor/preferences';

/**
 * Almacenamiento persistente (Preferences de Capacitor: SharedPreferences en Android,
 * localStorage en web). Se carga en memoria al arrancar para poder leer de forma síncrona.
 */
const KEYS = ['serverUrl', 'token', 'user', 'lastUsername', 'lastShiftSeen'] as const;
export type StorageKey = (typeof KEYS)[number];

const cache = new Map<StorageKey, string>();
const PREFIX = 'cronowork.';

export async function initStorage() {
  await Promise.all(
    KEYS.map(async (k) => {
      const { value } = await Preferences.get({ key: PREFIX + k });
      if (value != null) cache.set(k, value);
    })
  );
}

export function getItem(key: StorageKey): string | null {
  return cache.get(key) ?? null;
}

export function setItem(key: StorageKey, value: string | null) {
  if (value == null) {
    cache.delete(key);
    void Preferences.remove({ key: PREFIX + key });
  } else {
    cache.set(key, value);
    void Preferences.set({ key: PREFIX + key, value });
  }
}

/** Token de sesión sin "recordar": solo vive mientras la app/pestaña está abierta */
let volatileToken: string | null = null;
export function setVolatileToken(t: string | null) {
  volatileToken = t;
  try {
    if (t) sessionStorage.setItem(PREFIX + 'token', t);
    else sessionStorage.removeItem(PREFIX + 'token');
  } catch {
    /* sin sessionStorage */
  }
}
export function getVolatileToken(): string | null {
  if (volatileToken) return volatileToken;
  try {
    return sessionStorage.getItem(PREFIX + 'token');
  } catch {
    return null;
  }
}
