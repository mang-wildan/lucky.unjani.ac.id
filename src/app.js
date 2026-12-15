import express from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import publicRouter from '../routes/public.js';
import adminRouter from '../routes/admin.js';
import { createSessionMiddleware } from './auth.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function createApp() {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.set('views', path.join(root, 'views'));
  app.set('view engine', 'ejs');

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        fontSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: null
      }
    },
    crossOriginEmbedderPolicy: false
  }));

  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.use('/admin', createSessionMiddleware(), adminRouter);
  app.use(express.static(path.join(root, 'public'), { index: 'index.html', extensions: false }));
  app.use('/api', publicRouter);

  app.use((req, res) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
    }
    return res.status(404).type('text/plain').send('Halaman tidak ditemukan.');
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const isApi = req.path === '/api' || req.path.startsWith('/api/');

    if (error.type === 'entity.parse.failed') {
      if (isApi) return res.status(400).json({ error: 'Body JSON tidak valid.' });
      return res.status(400).type('text/plain').send('Permintaan tidak valid.');
    }
    if (error.type === 'entity.too.large') {
      if (isApi) return res.status(413).json({ error: 'Body permintaan terlalu besar.' });
      return res.status(413).type('text/plain').send('Permintaan terlalu besar.');
    }

    const status = Number(error.status || error.statusCode) || 500;
    if (status >= 500) console.error(error);
    if (isApi) {
      return res.status(status).json({
        error: status >= 500 ? 'Terjadi kesalahan pada server.' : 'Permintaan tidak valid.'
      });
    }
    return res.status(status).type('text/plain').send(
      status >= 500 ? 'Terjadi kesalahan pada server.' : 'Permintaan tidak valid.'
    );
  });

  return app;
}
