import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { DATA_DIR } from './config.js';
import type { Segment } from './time.js';

export const db = new Database(path.join(DATA_DIR, 'cronowork.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('boss','employee')),
  active INTEGER NOT NULL DEFAULT 1,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  segments TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  partner TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE (user_id, date)
);
CREATE INDEX IF NOT EXISTS idx_shifts_user_date ON shifts(user_id, date);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  start_at INTEGER NOT NULL,
  end_at INTEGER,
  location TEXT NOT NULL DEFAULT '',
  partner TEXT NOT NULL DEFAULT '',
  manual_pause_ms INTEGER,
  edited_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON sessions(user_id, date);

CREATE TABLE IF NOT EXISTS pauses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  start_at INTEGER NOT NULL,
  end_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_pauses_session ON pauses(session_id);
`);

// ---------- Tipos de filas ----------
export interface UserRow {
  id: number;
  username: string;
  name: string;
  password_hash: string;
  role: 'boss' | 'employee';
  active: number;
  token_version: number;
  created_at: number;
}

export interface ShiftRow {
  id: number;
  user_id: number;
  date: string;
  segments: string;
  location: string;
  partner: string;
  notes: string;
  updated_at: number;
  updated_by: number | null;
}

export interface SessionRow {
  id: number;
  user_id: number;
  date: string;
  start_at: number;
  end_at: number | null;
  location: string;
  partner: string;
  manual_pause_ms: number | null;
  edited_by: number | null;
  note: string;
}

export interface PauseRow {
  id: number;
  session_id: number;
  start_at: number;
  end_at: number | null;
}

// ---------- Serializadores ----------
export function publicUser(u: UserRow) {
  return {
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role,
    active: !!u.active,
    createdAt: u.created_at,
  };
}

export function serializeShift(s: ShiftRow) {
  return {
    id: s.id,
    userId: s.user_id,
    date: s.date,
    segments: JSON.parse(s.segments) as Segment[],
    location: s.location,
    partner: s.partner,
    notes: s.notes,
    updatedAt: s.updated_at,
  };
}

// ---------- Seed inicial ----------
const count = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
if (count === 0) {
  const hash = bcrypt.hashSync('1234', 10);
  const now = Date.now();
  const ins = db.prepare(
    'INSERT INTO users (username, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  db.transaction(() => {
    ins.run('jefe', 'Jefe', hash, 'boss', now);
    ins.run('empleado', 'Empleado', hash, 'employee', now);
    ins.run('carlos', 'Carlos', hash, 'employee', now);
  })();
  console.log('[db] Base de datos vacía: creados usuarios iniciales jefe / empleado / carlos (contraseña 1234)');
}
