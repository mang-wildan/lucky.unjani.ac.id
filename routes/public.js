import express from 'express';
import { getPublicState, spin, getSummary } from '../src/draw.js';
import { DomainError } from '../src/validate.js';

const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/state', async (req, res) => {
  res.json(await getPublicState());
});

router.post('/spin', async (req, res) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ error: 'Content-Type harus application/json.' });
  }
  const origin = req.get('origin');
  if (origin) {
    const expectedOrigin = `${req.protocol}://${req.get('host')}`;
    if (origin !== expectedOrigin) {
      return res.status(403).json({ error: 'Permintaan lintas situs ditolak.' });
    }
  }

  try {
    const { runId, expectedDrawn } = req.body ?? {};
    const result = await spin({ runId, expectedDrawn, actor: 'front', ip: req.ip });
    return res.json(result);
  } catch (error) {
    if (error instanceof DomainError) {
      return res.status(error.status).json({ error: error.message, code: error.code });
    }
    throw error;
  }
});

router.get('/summary', async (req, res) => {
  const summary = await getSummary();
  if (!summary) {
    return res.status(409).json({
      error: 'Ringkasan tersedia setelah semua undian selesai.',
      code: 'NOT_FINISHED'
    });
  }
  return res.json(summary);
});

export default router;
