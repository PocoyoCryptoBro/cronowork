import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { PORT, PUBLIC_DIR } from './config.js';
import './db.js';
import { userFromToken } from './auth.js';
import { addClient, removeClient } from './events.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import shiftRoutes from './routes/shifts.js';
import clockRoutes from './routes/clock.js';
import historyRoutes from './routes/history.js';

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');

// La app Android (http://localhost / capacitor://localhost) llama a la API desde otro origen.
// La autenticación va por cabecera Bearer (sin cookies), así que permitir cualquier origen es seguro.
app.use(cors({ origin: true, credentials: false }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, app: 'CronoWork', time: Date.now() }));

// ---------- Tiempo real (Server-Sent Events) ----------
// EventSource no permite cabeceras, por eso el token va en la query.
app.get('/api/events', (req, res) => {
  const user = userFromToken(typeof req.query.token === 'string' ? req.query.token : undefined);
  if (!user) return res.status(401).end();

  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // evita el buffer de Nginx / NPM
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n');
  res.write(`event: hello\ndata: ${JSON.stringify({ userId: user.id, serverNow: Date.now() })}\n\n`);

  const id = addClient(user.id, user.role, res);
  req.on('close', () => removeClient(id));
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/shifts', shiftRoutes);
app.use('/api/clock', clockRoutes);
app.use('/api', historyRoutes);

app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// ---------- Frontend web (PWA) compilado ----------
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(
    express.static(PUBLIC_DIR, {
      index: false,
      setHeaders(res, file) {
        if (file.endsWith('index.html') || file.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache');
        else if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });
}

// Manejador de errores genérico
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  if (res.headersSent) return;
  res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[CronoWork] Servidor escuchando en http://0.0.0.0:${PORT} (TZ=${process.env.TZ || 'sistema'})`);
});
