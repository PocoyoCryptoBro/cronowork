import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const PORT = Number(process.env.PORT || 3000);
export const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
export const PUBLIC_DIR = path.resolve(process.env.PUBLIC_DIR || './public');

fs.mkdirSync(DATA_DIR, { recursive: true });

/**
 * Si no se define JWT_SECRET (o se deja el valor de ejemplo), se genera uno
 * aleatorio la primera vez y se guarda en el volumen de datos, así sobrevive
 * a reinicios y actualizaciones sin tener que escribirlo a mano.
 */
function resolveSecret(): string {
  const env = process.env.JWT_SECRET?.trim();
  if (env && env !== 'cambia-esto' && env.length >= 16) return env;
  const file = path.join(DATA_DIR, 'jwt.secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, secret, { mode: 0o600 });
  console.log('[config] JWT_SECRET generado y guardado en', file);
  return secret;
}

export const JWT_SECRET = resolveSecret();
