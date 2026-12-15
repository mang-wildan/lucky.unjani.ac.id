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
import { query } from '../src/db.js';
import { logAudit } from '../src/draw.js';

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

router.get('/', requireAdmin, (req, res) => {
  return res.render('admin', { admin: req.session.admin });
});

export default router;
