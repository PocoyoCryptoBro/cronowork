export type Role = 'boss' | 'employee';
export type ClockState = 'off' | 'working' | 'paused';

export interface User {
  id: number;
  username: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: number;
}

export interface Segment {
  start: string;
  end: string;
}

export interface Shift {
  id: number;
  userId: number;
  date: string;
  segments: Segment[];
  location: string;
  partner: string;
  notes: string;
  updatedAt: number;
}

export interface Pause {
  id: number;
  startAt: number;
  endAt: number | null;
}

export interface WorkSession {
  id: number;
  userId: number;
  date: string;
  startAt: number;
  endAt: number | null;
  location: string;
  partner: string;
  note: string;
  edited: boolean;
  pauses: Pause[];
  pauseMs: number;
  workedMs: number;
  status: ClockState;
}

export interface ClockStatus {
  userId: number;
  name: string;
  username: string;
  status: ClockState;
  session: WorkSession | null;
  todaySessions: WorkSession[];
  todayWorkedMs: number;
  todayPauseMs: number;
  todayShift: Shift | null;
  assignedMs: number;
  serverNow: number;
}

export interface LiveEntry extends ClockStatus {
  user: User;
}

export interface HistoryDay {
  userId: number;
  userName: string;
  date: string;
  sessions: WorkSession[];
  shift: Shift | null;
  workedMs: number;
  pauseMs: number;
  assignedMs: number;
  balanceMs: number;
  ongoing: boolean;
}

export interface HistoryResponse {
  month: string;
  from: string;
  to: string;
  days: HistoryDay[];
  totals: { workedMs: number; pauseMs: number; assignedMs: number; balanceMs: number };
}
