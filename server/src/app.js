import express from 'express';
import cors from 'cors';
import { getConfig } from './config.js';
import { authRouter } from './routes/auth.js';
import { matchesRouter } from './routes/matches.js';
import { newsRouter } from './routes/news.js';

export function createApp() {
  const app = express();
  const { clientOrigin } = getConfig();

  app.disable('x-powered-by');
  const origins = String(clientOrigin || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  app.use(cors({ origin: origins.length <= 1 ? origins[0] || true : origins }));
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/news', newsRouter);

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) {
      return next(err);
    }
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}
