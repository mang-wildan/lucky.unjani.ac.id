import crypto from 'node:crypto';
import { promisify } from 'node:util';
import session from 'express-session';
import { config } from './config.js';

const scryptAsync = promisify(crypto.scrypt);
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

export const MIN_PASSWORD_LENGTH = 10;

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new TypeError('Password harus berupa teks yang tidak kosong.');
  }
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 128 * SCRYPT_N * SCRYPT_R + 1024 * 1024
  });
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (
    !Number.isInteger(N) || N < 1024 || N > 1048576 || (N & (N - 1)) !== 0 ||
    !Number.isInteger(r) || r < 1 || r > 32 ||
    !Number.isInteger(p) || p < 1 || p > 16 ||
    !/^[0-9a-f]+$/i.test(parts[4]) || !/^[0-9a-f]+$/i.test(parts[5])
  ) {
    return false;
  }

  const salt = Buffer.from(parts[4], 'hex');
  const expected = Buffer.from(parts[5], 'hex');
  if (salt.length === 0 || expected.length === 0) return false;

  try {
    const actual = Buffer.from(await scryptAsync(password, salt, expected.length, {
      N,
      r,
      p,
      maxmem: 128 * N * r + 1024 * 1024
    }));
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function csrfMatches(expected, supplied) {
  if (typeof expected !== 'string' || typeof supplied !== 'string') return false;
  if (!expected || !supplied) return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export function ensureCsrf(req) {
  if (!req.session) throw new Error('Session tidak tersedia.');
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
}

export function requireCsrf(req, res, next) {
  const supplied = req.body?._csrf || req.get('x-csrf-token') || '';
  if (csrfMatches(req.session?.csrfToken, supplied)) return next();
  return res.status(403).type('text/plain').send(
    'Permintaan ditolak: token keamanan tidak valid. Muat ulang halaman lalu coba lagi.'
  );
}

export function requireAdmin(req, res, next) {
  if (req.session?.admin?.id) {
    res.locals.admin = req.session.admin;
    return next();
  }
  if (req.path.endsWith('.json')) {
    return res.status(401).json({ error: 'Sesi admin diperlukan.' });
  }
  return res.redirect(302, '/admin/login');
}

// ponytail: sesi disimpan di memori proses. Cukup untuk satu admin dan satu proses;
// pindahkan ke penyimpanan persisten bila aplikasi dijalankan multi-proses.
export function createSessionMiddleware() {
  if (!config.session.secret || config.session.secret.length < 32) {
    throw new Error('SESSION_SECRET wajib diisi minimal 32 karakter.');
  }
  return session({
    name: config.session.name,
    secret: config.session.secret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: 'auto',
      maxAge: config.session.hours * 60 * 60 * 1000
    }
  });
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

export async function issueSession(req, admin) {
  await regenerateSession(req);
  req.session.admin = { id: admin.id, username: admin.username };
  ensureCsrf(req);
  await saveSession(req);
}

export async function destroySession(req, res) {
  await new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
  res.clearCookie(config.session.name);
}

// ponytail: throttle login per proses. Cukup untuk satu admin; pakai store bersama bila multi-proses.
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const loginFailures = new Map();

function pruneLoginFailures(now) {
  if (loginFailures.size < 1000) return;
  for (const [key, entry] of loginFailures) {
    if (entry.blockedUntil <= now && now - entry.windowStart > LOGIN_WINDOW_MS) {
      loginFailures.delete(key);
    }
  }
}

export function recordLoginFailure(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  let entry = loginFailures.get(key);
  if (!entry || (entry.blockedUntil <= now && now - entry.windowStart > LOGIN_WINDOW_MS)) {
    entry = { count: 0, windowStart: now, blockedUntil: 0 };
  }
  entry.count += 1;
  if (entry.count >= LOGIN_MAX_FAILURES) {
    entry.blockedUntil = now + LOGIN_WINDOW_MS;
  }
  loginFailures.set(key, entry);
  pruneLoginFailures(now);
}

export function isLoginLimited(ip) {
  const entry = loginFailures.get(String(ip || 'unknown'));
  if (!entry) return false;
  const now = Date.now();
  if (entry.blockedUntil > now) return true;
  if (now - entry.windowStart > LOGIN_WINDOW_MS) {
    loginFailures.delete(String(ip || 'unknown'));
    return false;
  }
  return entry.count >= LOGIN_MAX_FAILURES;
}

export function clearLoginFailures(ip) {
  loginFailures.delete(String(ip || 'unknown'));
}
