import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { db, type UserRow } from './db.js';
import { JWT_SECRET } from './config.js';

interface TokenPayload {
  sub: number;
  tv: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserRow;
    }
  }
}

export function signToken(user: UserRow, remember: boolean): string {
  return jwt.sign({ sub: user.id, tv: user.token_version }, JWT_SECRET, {
    expiresIn: remember ? '60d' : '12h',
  });
}

const getUser = db.prepare('SELECT * FROM users WHERE id = ?');

export function userFromToken(token: string | undefined): UserRow | null {
  if (!token) return null;
  try {
    const p = jwt.verify(token, JWT_SECRET) as unknown as TokenPayload;
    const u = getUser.get(Number(p.sub)) as UserRow | undefined;
    if (!u || !u.active || u.token_version !== p.tv) return null;
    return u;
  } catch {
    return null;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const user = userFromToken(token);
  if (!user) return res.status(401).json({ error: 'Sesión no válida o caducada' });
  req.user = user;
  next();
}

export function requireBoss(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'boss') return res.status(403).json({ error: 'Solo el jefe/encargado puede hacer esto' });
  next();
}
