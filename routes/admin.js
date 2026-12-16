import express from 'express';
import {
  ensureCsrf,
  requireCsrf,
  requireAdmin,
  isLoginLimited,
  recordLoginFailure,
  clearLoginFailures,
  verifyPassword,
  issueSession,
  destroySession
} from '../src/auth.js';
import { query, nowWib } from '../src/db.js';
import {
  addParticipant,
  updateParticipant,
  setParticipantActive,
  removeParticipant,
  setPrewinners,
  setDisplayVariant,
  startEvent,
  undoLastDraw,
  resetEvent,
  listResults,
  logAudit,
  getAdminPageData,
  getMonitorData
} from '../src/draw.js';
import { DomainError } from '../src/validate.js';
import { resultsToCsv } from '../src/csv.js';

const router = express.Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (req.session) {
    ensureCsrf(req);
    res.locals.csrfToken = req.session.csrfToken;
    if (req.session.flash) {
      res.locals.flash = req.session.flash;
      delete req.session.flash;
    }
  }
  next();
});

router.get('/login', (req, res) => {
  if (req.session.admin) return res.redirect(303, '/admin');
  return res.render('login', { error: null, username: '' });
});

router.post('/login', requireCsrf, async (req, res) => {
  const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const ip = req.ip;

  if (isLoginLimited(ip)) {
    return res.status(429).render('login', {
      error: 'Terlalu banyak percobaan masuk. Coba lagi beberapa menit lagi.',
      username
    });
  }

  const admins = username
    ? await query('SELECT id, username, password_hash FROM admins WHERE username = ?', [username])
    : [];
  const admin = admins[0] ?? null;
  const valid = admin ? await verifyPassword(password, admin.password_hash) : false;

  if (!valid) {
    recordLoginFailure(ip);
    await logAudit(username.slice(0, 50) || 'unknown', 'login_failed', 'Login admin gagal.', ip);
    return res.status(401).render('login', {
      error: 'Username atau password salah.',
      username
    });
  }

  clearLoginFailures(ip);
  await issueSession(req, admin);
  await logAudit(admin.username, 'login_success', 'Login admin berhasil.', ip);
  return res.redirect(303, '/admin');
});

router.post('/logout', requireAdmin, requireCsrf, async (req, res) => {
  const actor = req.session.admin.username;
  await logAudit(actor, 'logout', 'Logout admin.', req.ip);
  await destroySession(req, res);
  return res.redirect(303, '/admin/login');
});

router.use(requireAdmin);

function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

async function runAdminAction(req, res, action, { anchor = '', successMessage } = {}) {
  try {
    const result = await action();
    setFlash(
      req,
      'success',
      typeof successMessage === 'function' ? successMessage(result) : successMessage
    );
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    setFlash(req, 'error', error.message);
  }
  return res.redirect(303, `/admin${anchor}`);
}

router.get('/', async (req, res) => {
  const data = await getAdminPageData();
  return res.render('admin', { admin: req.session.admin, ...data });
});

router.post('/participants', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  return runAdminAction(
    req,
    res,
    () => addParticipant(req.body.unit, req.body.name, actor, req.ip),
    { anchor: '#peserta', successMessage: 'Peserta ditambahkan.' }
  );
});

router.post('/participants/:id/update', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  return runAdminAction(
    req,
    res,
    () => updateParticipant(req.params.id, req.body.unit, req.body.name, actor, req.ip),
    { anchor: '#peserta', successMessage: 'Data peserta diperbarui.' }
  );
});

router.post('/participants/:id/toggle', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  if (req.body.active !== '1' && req.body.active !== '0') {
    setFlash(req, 'error', 'Status peserta tidak valid.');
    return res.redirect(303, '/admin#peserta');
  }
  const active = req.body.active === '1';
  return runAdminAction(
    req,
    res,
    () => setParticipantActive(req.params.id, active, actor, req.ip),
    {
      anchor: '#peserta',
      successMessage: (result) =>
        `Status peserta diperbarui.${result.prewinnerRemoved ? ' Pilihan Mobil 2023 peserta itu ikut dihapus.' : ''}`
    }
  );
});

router.post('/participants/:id/delete', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  return runAdminAction(
    req,
    res,
    () => removeParticipant(req.params.id, actor, req.ip),
    { anchor: '#peserta', successMessage: 'Peserta dihapus.' }
  );
});

router.post('/prewinners', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  const ids = [req.body.winner1, req.body.winner2].filter(
    (value) => typeof value === 'string' && value.trim() !== ''
  );
  if (ids.length !== 2) {
    setFlash(req, 'error', 'Pilih tepat dua peserta berbeda untuk Mobil 2023.');
    return res.redirect(303, '/admin#prewinner');
  }
  return runAdminAction(
    req,
    res,
    () => setPrewinners(ids, actor, req.ip),
    { anchor: '#prewinner', successMessage: 'Pilihan Mobil 2023 (rahasia) disimpan.' }
  );
});

router.post('/settings/variant', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  return runAdminAction(
    req,
    res,
    () => setDisplayVariant(req.body.variant, actor, req.ip),
    {
      anchor: '#tampilan',
      successMessage: (result) =>
        `Tampilan layar depan disimpan: ${result.id.padStart(2, '0')} ${result.name}.`
    }
  );
});

router.post('/event/start', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  return runAdminAction(
    req,
    res,
    () => startEvent(actor, req.ip),
    {
      anchor: '#monitor',
      successMessage: 'Acara dimulai. Peserta dan pilihan Mobil 2023 sekarang terkunci.'
    }
  );
});

router.post('/event/undo', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  return runAdminAction(
    req,
    res,
    () => undoLastDraw(actor, req.ip),
    {
      anchor: '#monitor',
      successMessage: (result) =>
        `Undian terakhir (${result.removed.turnNo}) dibatalkan: ${result.removed.name} (${result.removed.label}).`
    }
  );
});

router.post('/event/reset', requireCsrf, (req, res) => {
  const actor = req.session.admin.username;
  return runAdminAction(
    req,
    res,
    () => resetEvent(actor, req.ip),
    {
      anchor: '#acara',
      successMessage: (result) =>
        `Acara direset. ${result.removedDraws} hasil undian dihapus; peserta dan pilihan Mobil 2023 dipertahankan.`
    }
  );
});

router.get('/monitor.json', async (req, res) => {
  return res.json(await getMonitorData());
});

router.get('/export.csv', async (req, res) => {
  const results = await listResults();
  const csv = resultsToCsv(results);
  await logAudit(req.session.admin.username, 'export_csv', `Mengekspor ${results.length} hasil undian ke CSV.`, req.ip);
  const stamp = nowWib().replace(/[^0-9]/g, '').slice(0, 12);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="hasil-undian-${stamp}.csv"`);
  return res.send(csv);
});

export default router;
