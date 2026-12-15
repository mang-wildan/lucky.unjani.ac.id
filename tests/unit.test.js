import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  csrfMatches,
  recordLoginFailure,
  isLoginLimited,
  clearLoginFailures
} from '../src/auth.js';
import { formatWib, closePool } from '../src/db.js';

test('formatWib mengonversi UTC ke WIB', () => {
  assert.equal(formatWib(new Date('2026-12-15T08:56:17.000Z')), '2026-12-15 15:56:17');
});

test('hashPassword menghasilkan hash scrypt dan verifyPassword memverifikasinya', async () => {
  const hash = await hashPassword('rahasia-uji-123');
  assert.match(hash, /^scrypt\$16384\$8\$1\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.equal(await verifyPassword('rahasia-uji-123', hash), true);
  assert.equal(await verifyPassword('salah-password', hash), false);
  assert.equal(await verifyPassword('rahasia-uji-123', 'bukan-hash'), false);
});

test('csrfMatches membandingkan token dengan aman', () => {
  assert.equal(csrfMatches('abc123', 'abc123'), true);
  assert.equal(csrfMatches('abc123', 'abc124'), false);
  assert.equal(csrfMatches('abc123', ''), false);
  assert.equal(csrfMatches('', ''), false);
});

test('login limiter memblokir setelah 5 kegagalan lalu bersih setelah sukses', () => {
  const ip = '203.0.113.10';
  for (let i = 0; i < 5; i += 1) recordLoginFailure(ip);
  assert.equal(isLoginLimited(ip), true);
  clearLoginFailures(ip);
  assert.equal(isLoginLimited(ip), false);
});

test.after(async () => {
  await closePool();
});
