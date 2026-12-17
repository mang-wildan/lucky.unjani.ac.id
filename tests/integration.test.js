import 'dotenv/config';
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';

const testDbName = process.env.TEST_DB_NAME || 'unjani_undian_test';
if (!testDbName.endsWith('_test')) {
  throw new Error('TEST_DB_NAME wajib berakhiran _test.');
}
process.env.DB_NAME = testDbName;
process.env.SESSION_SECRET ||= 'integration-test-session-secret-0123456789abcdef';

const { resetTestDb, closeTestDb } = await import('./helpers.js');
const { createApp } = await import('../src/app.js');
const {
  addParticipant,
  updateParticipant,
  setParticipantActive,
  removeParticipant,
  setPrewinners,
  setDisplayVariant,
  startEvent,
  getPublicState,
  spin,
  undoLastDraw,
  resetEvent,
  getSummary,
  listResults,
  getAdminPageData,
  getMonitorData
} = await import('../src/draw.js');
const { cleanName, cleanUnit, DomainError } = await import('../src/validate.js');
const { query, execute, closePool, nowWib } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');

beforeEach(async () => {
  await resetTestDb();
});

after(async () => {
  await closePool();
  await closeTestDb();
});

async function participantByUnit(unit) {
  const rows = await query('SELECT id, unit, name, active FROM participants WHERE unit = ?', [unit]);
  return rows[0];
}

const FIXTURE_NAMES = {
  'Fakultas Hukum': 'Andi Saputra',
  'Fakultas Kedokteran': 'Budi Santoso',
  'Fakultas Psikologi': 'Citra Lestari',
  'Fakultas Kedokteran Gigi': 'Dewi Anggraini',
  'Fakultas Ilmu Sosial dan Ilmu Politik': 'Eko Prasetyo',
  'Fakultas Ilmu dan Teknologi Kesehatan': 'Fitri Handayani',
  'Fakultas Sains dan Informatika': 'Gilang Ramadhan',
  'Fakultas Farmasi': 'Hana Pertiwi',
  'Fakultas Teknik': 'Indra Wijaya',
  'Fakultas Teknologi Manufaktur': 'Joko Susilo',
  'Fakultas Ekonomi dan Bisnis': 'Kartika Sari'
};

async function applyFixtureNames() {
  for (const [unit, name] of Object.entries(FIXTURE_NAMES)) {
    await query('UPDATE participants SET name = ? WHERE unit = ?', [name, unit]);
  }
}

const ACTIVE_UNITS = [
  'Fakultas Ekonomi dan Bisnis',
  'Fakultas Farmasi',
  'Fakultas Ilmu dan Teknologi Kesehatan',
  'Fakultas Ilmu Sosial dan Ilmu Politik',
  'Fakultas Kedokteran',
  'Fakultas Kedokteran Gigi',
  'Fakultas Sains dan Informatika',
  'Fakultas Teknik',
  'Fakultas Teknologi Manufaktur'
];

async function configureNine() {
  for (const unit of ['Fakultas Hukum', 'Fakultas Psikologi']) {
    const participant = await participantByUnit(unit);
    await setParticipantActive(participant.id, false, 'admin', '127.0.0.1');
  }
  await applyFixtureNames();
  const prewinnerIds = [];
  for (const unit of ['Fakultas Kedokteran', 'Fakultas Ekonomi dan Bisnis']) {
    prewinnerIds.push((await participantByUnit(unit)).id);
  }
  await setPrewinners(prewinnerIds, 'admin', '127.0.0.1');
  return prewinnerIds;
}

async function startConfiguredEvent() {
  await configureNine();
  return startEvent('admin', '127.0.0.1');
}

const EXPECTED_WINNERS = [
  { name: 'Kartika Sari', unit: 'Fakultas Ekonomi dan Bisnis' },
  { name: 'Hana Pertiwi', unit: 'Fakultas Farmasi' },
  { name: 'Fitri Handayani', unit: 'Fakultas Ilmu dan Teknologi Kesehatan' },
  { name: 'Eko Prasetyo', unit: 'Fakultas Ilmu Sosial dan Ilmu Politik' },
  { name: 'Budi Santoso', unit: 'Fakultas Kedokteran' },
  { name: 'Dewi Anggraini', unit: 'Fakultas Kedokteran Gigi' },
  { name: 'Gilang Ramadhan', unit: 'Fakultas Sains dan Informatika' },
  { name: 'Indra Wijaya', unit: 'Fakultas Teknik' },
  { name: 'Joko Susilo', unit: 'Fakultas Teknologi Manufaktur' }
];
const EXPECTED_NAMES = EXPECTED_WINNERS.map((winner) => winner.name);
const EXPECTED_UNITS = EXPECTED_WINNERS.map((winner) => winner.unit);
const PREWINNER_UNITS = new Set(['Fakultas Kedokteran', 'Fakultas Ekonomi dan Bisnis']);
const EXPECTED_YEARS = EXPECTED_WINNERS.map((winner) =>
  PREWINNER_UNITS.has(winner.unit) ? 2023 : 2026
);
const ALL_UNITS = [
  'Fakultas Hukum',
  'Fakultas Kedokteran',
  'Fakultas Psikologi',
  'Fakultas Kedokteran Gigi',
  'Fakultas Ilmu Sosial dan Ilmu Politik',
  'Fakultas Ilmu dan Teknologi Kesehatan',
  'Fakultas Sains dan Informatika',
  'Fakultas Farmasi',
  'Fakultas Teknik',
  'Fakultas Teknologi Manufaktur',
  'Fakultas Ekonomi dan Bisnis'
];
const TEST_ADMIN_USERNAME = 'admin';
const TEST_ADMIN_PASSWORD = 'TestAdmin-2026!';

function setCookieHeaders(response) {
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers.getSetCookie();
  }
  const cookie = response.headers.get('set-cookie');
  return cookie ? [cookie] : [];
}

function sessionCookie(response) {
  const header = setCookieHeaders(response)[0] || '';
  return header.split(';')[0];
}

async function seedTestAdmin() {
  const passwordHash = await hashPassword(TEST_ADMIN_PASSWORD);
  await execute(
    'INSERT INTO admins (username, password_hash, created_at) VALUES (?, ?, ?)',
    [TEST_ADMIN_USERNAME, passwordHash, nowWib()]
  );
}

async function openLoginForm(baseUrl) {
  const response = await fetch(`${baseUrl}/admin/login`, { redirect: 'manual' });
  const html = await response.text();
  const rawCookie = setCookieHeaders(response)[0] || '';
  return {
    response,
    html,
    cookie: rawCookie.split(';')[0],
    rawCookie,
    csrfToken: html.match(/name="_csrf" value="([^"]+)"/)?.[1] || ''
  };
}

async function adminLogin(baseUrl) {
  const form = await openLoginForm(baseUrl);
  const login = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: form.cookie
    },
    body: new URLSearchParams({
      username: TEST_ADMIN_USERNAME,
      password: TEST_ADMIN_PASSWORD,
      _csrf: form.csrfToken
    })
  });
  if (login.status !== 303) {
    throw new Error(`Login uji gagal dengan status ${login.status}.`);
  }
  const cookie = sessionCookie(login) || form.cookie;
  const dashboard = await fetch(`${baseUrl}/admin`, {
    headers: { Cookie: cookie }
  });
  const html = await dashboard.text();
  return {
    cookie,
    csrf: html.match(/name="_csrf" value="([^"]+)"/)?.[1] || '',
    html,
    dashboardStatus: dashboard.status
  };
}

async function withServer(fn) {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

test('cleanUnit dan cleanName merapikan spasi serta memvalidasi input', () => {
  assert.equal(cleanUnit('  Fakultas   Hukum  '), 'Fakultas Hukum');
  assert.throws(() => cleanUnit(''), (error) => error instanceof DomainError && error.code === 'INVALID_UNIT');
  assert.throws(() => cleanUnit('Fakultas\nHukum'), (error) => error instanceof DomainError);
  assert.throws(() => cleanUnit('x'.repeat(101)), (error) => error instanceof DomainError);
  assert.equal(cleanName('  Budi   Santoso  '), 'Budi Santoso');
  assert.equal(cleanName(''), '');
  assert.equal(cleanName(undefined), '');
  assert.throws(() => cleanName('Budi\nSantoso'), (error) => error instanceof DomainError);
  assert.throws(() => cleanName('x'.repeat(101)), (error) => error instanceof DomainError);
});

test('addParticipant menyimpan Unit Kerja dan Nama, menolak unit duplikat, dan mencatat audit', async () => {
  const beforeCount = Number((await query('SELECT COUNT(*) AS n FROM participants'))[0].n);

  const newId = await addParticipant('  Fakultas   Baru  ', '  Peserta   Baru  ', 'admin', '127.0.0.1');
  assert.ok(Number.isInteger(newId));
  const added = await participantByUnit('Fakultas Baru');
  assert.equal(added.unit, 'Fakultas Baru');
  assert.equal(added.name, 'Peserta Baru');
  assert.equal(Number(added.active), 1);

  await assert.rejects(
    addParticipant('fakultas baru', 'Peserta Lain', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'DUPLICATE_UNIT'
  );

  const afterCount = Number((await query('SELECT COUNT(*) AS n FROM participants'))[0].n);
  assert.equal(afterCount, beforeCount + 1);

  const logs = await query("SELECT actor, ip FROM audit_logs WHERE action = 'participant_add'");
  assert.equal(logs.length, 1);
  assert.equal(logs[0].actor, 'admin');
  assert.equal(logs[0].ip, '127.0.0.1');
});

test('updateParticipant memperbarui Unit Kerja dan Nama serta menolak unit duplikat', async () => {
  const teknik = await participantByUnit('Fakultas Teknik');
  await updateParticipant(teknik.id, 'Fakultas Teknik Uji', 'Nama Uji', 'admin', '127.0.0.1');
  const updated = await participantByUnit('Fakultas Teknik Uji');
  assert.equal(updated.id, teknik.id);
  assert.equal(updated.name, 'Nama Uji');

  await assert.rejects(
    updateParticipant(teknik.id, 'Fakultas Hukum', 'Nama Lain', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'DUPLICATE_UNIT'
  );
  await assert.rejects(
    updateParticipant(999999, 'Fakultas Baru', 'Nama Baru', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'PARTICIPANT_NOT_FOUND'
  );
  await assert.rejects(
    updateParticipant(teknik.id, '   ', 'Nama Uji', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'INVALID_UNIT'
  );

  const logs = await query("SELECT actor FROM audit_logs WHERE action = 'participant_update'");
  assert.equal(logs.length, 1);
  assert.equal(logs[0].actor, 'admin');
});

test('setParticipantActive dan removeParticipant mengubah data serta mencatat audit', async () => {
  const hukum = await participantByUnit('Fakultas Hukum');

  await setParticipantActive(hukum.id, false, 'admin', '127.0.0.1');
  assert.equal(Number((await participantByUnit('Fakultas Hukum')).active), 0);
  await setParticipantActive(hukum.id, true, 'admin', '127.0.0.1');
  assert.equal(Number((await participantByUnit('Fakultas Hukum')).active), 1);

  await removeParticipant(hukum.id, 'admin', '127.0.0.1');
  assert.equal(await participantByUnit('Fakultas Hukum'), undefined);

  const logs = await query(
    "SELECT action FROM audit_logs WHERE action IN ('participant_deactivate', 'participant_activate', 'participant_delete') ORDER BY id"
  );
  assert.deepEqual(logs.map((row) => row.action), [
    'participant_deactivate',
    'participant_activate',
    'participant_delete'
  ]);
});

test('setPrewinners hanya menerima dua peserta aktif yang berbeda dan bisa dikosongkan', async () => {
  const hukum = await participantByUnit('Fakultas Hukum');
  const teknik = await participantByUnit('Fakultas Teknik');
  const psikologi = await participantByUnit('Fakultas Psikologi');

  await assert.rejects(
    setPrewinners([hukum.id], 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'PREWINNER_COUNT'
  );
  await assert.rejects(
    setPrewinners([hukum.id, hukum.id], 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'PREWINNER_COUNT'
  );
  await assert.rejects(
    setPrewinners([hukum.id, teknik.id, psikologi.id], 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'PREWINNER_COUNT'
  );

  await setPrewinners([hukum.id, teknik.id], 'admin', '127.0.0.1');
  const selected = await query('SELECT participant_id, prize_year FROM prewinners ORDER BY participant_id');
  assert.equal(selected.length, 2);
  assert.ok(selected.every((row) => Number(row.prize_year) === 2023));

  await setParticipantActive(hukum.id, false, 'admin', '127.0.0.1');
  const afterDeactivate = await query('SELECT participant_id FROM prewinners');
  assert.deepEqual(afterDeactivate.map((row) => row.participant_id), [teknik.id]);

  await assert.rejects(
    setPrewinners([hukum.id, teknik.id], 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'PREWINNER_INACTIVE'
  );

  await setPrewinners([], 'admin', '127.0.0.1');
  assert.equal((await query('SELECT COUNT(*) AS n FROM prewinners'))[0].n, 0);

  const logs = await query(
    "SELECT action FROM audit_logs WHERE action IN ('prewinners_set', 'prewinners_clear') ORDER BY id"
  );
  assert.deepEqual(logs.map((row) => row.action), ['prewinners_set', 'prewinners_clear']);
});

test('menghapus prewinner menghapus pilihan rahasianya lewat cascade', async () => {
  const hukum = await participantByUnit('Fakultas Hukum');
  const teknik = await participantByUnit('Fakultas Teknik');
  await setPrewinners([hukum.id, teknik.id], 'admin', '127.0.0.1');

  await removeParticipant(teknik.id, 'admin', '127.0.0.1');
  const remaining = await query('SELECT participant_id FROM prewinners');
  assert.deepEqual(remaining.map((row) => row.participant_id), [hukum.id]);
});

test('setDisplayVariant menyimpan 12 pilihan tampilan, memvalidasi, dan bertahan lintas acara', async () => {
  const initial = await getAdminPageData();
  assert.equal(initial.displayVariant, 'bola');
  assert.equal(initial.variantOptions.length, 12);
  assert.deepEqual(
    initial.variantOptions.map((variant) => variant.key),
    [
      'bola',
      'papan',
      'amplop',
      'kartu',
      'marmer',
      'brankas',
      'tirai',
      'nota',
      'tipografi',
      'domino',
      'roda',
      'roda-lambat'
    ]
  );
  assert.deepEqual(
    initial.variantOptions.map((variant) => variant.id),
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']
  );
  assert.ok(initial.variantOptions.every((variant) => variant.description.length > 10));
  assert.equal(initial.activeVariant.name, 'Kocok Bola');

  const saved = await setDisplayVariant('papan', 'admin', '127.0.0.1');
  assert.deepEqual(saved, { key: 'papan', id: '2', name: 'Papan Putar' });
  assert.equal((await getPublicState()).variant, 'papan');

  const byId = await setDisplayVariant('11', 'admin', '127.0.0.1');
  assert.equal(byId.key, 'roda');
  assert.equal(byId.name, 'Roda Undian');
  assert.equal((await getPublicState()).variant, 'roda');

  await assert.rejects(
    setDisplayVariant('tampilan-tidak-ada', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'INVALID_VARIANT'
  );

  await configureNine();
  await startEvent('admin', '127.0.0.1');
  assert.equal((await getPublicState()).variant, 'roda');
  await spin({ runId: 1, expectedDrawn: 0, actor: 'front', ip: '127.0.0.1' });
  assert.equal((await getPublicState()).variant, 'roda');
  await resetEvent('admin', '127.0.0.1');
  assert.equal((await getPublicState()).variant, 'roda');

  const data = await getAdminPageData();
  assert.equal(data.displayVariant, 'roda');
  assert.equal(data.event.displayVariant, 'roda');
  assert.equal(data.activeVariant.name, 'Roda Undian');
  const logs = await query(
    "SELECT action, detail FROM audit_logs WHERE action = 'variant_set' ORDER BY id"
  );
  assert.deepEqual(logs.map((row) => row.action), ['variant_set', 'variant_set']);
  assert.match(logs[0].detail, /02 Papan Putar/);
  assert.match(logs[1].detail, /11 Roda Undian/);

  const slow = await setDisplayVariant('12', 'admin', '127.0.0.1');
  assert.equal(slow.key, 'roda-lambat');
  assert.equal(slow.name, 'Roda Undian Lambat');
  assert.equal((await getPublicState()).variant, 'roda-lambat');
  const slowData = await getAdminPageData();
  assert.equal(slowData.activeVariant.name, 'Roda Undian Lambat');
  const slowLogs = await query(
    "SELECT detail FROM audit_logs WHERE action = 'variant_set' ORDER BY id"
  );
  assert.match(slowLogs[2].detail, /12 Roda Undian Lambat/);
});

test('startEvent menolak peserta aktif yang bukan 9 atau prewinner yang belum 2 tanpa assignment parsial', async () => {
  await assert.rejects(
    startEvent('admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'INVALID_ACTIVE_COUNT'
  );

  for (const name of ['Fakultas Hukum', 'Fakultas Psikologi']) {
    const participant = await participantByUnit(name);
    await setParticipantActive(participant.id, false, 'admin', '127.0.0.1');
  }
  await assert.rejects(
    startEvent('admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'INVALID_PREWINNER_COUNT'
  );

  const event = (await query('SELECT status, run_no FROM events WHERE id = 1'))[0];
  assert.equal(event.status, 'draft');
  assert.equal(Number(event.run_no), 0);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM assignments'))[0].n), 0);
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'event_start'"))[0].n), 0);
});

test('startEvent membekukan urutan A-Z nama fakultas dan memetakan prewinner ke Mobil 2023', async () => {
  const prewinnerIds = await configureNine();
  const started = await startEvent('admin', '127.0.0.1');
  assert.equal(started.runId, 1);

  const event = (await query('SELECT status, run_no, started_at, finished_at FROM events WHERE id = 1'))[0];
  assert.equal(event.status, 'running');
  assert.equal(Number(event.run_no), 1);
  assert.match(event.started_at, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  assert.equal(event.finished_at, null);

  const assignments = await query(`
    SELECT a.turn_no, a.participant_id, p.name, p.unit, pr.\`year\` AS prize_year, pr.label, a.prize_id
    FROM assignments a
    JOIN participants p ON p.id = a.participant_id
    JOIN prizes pr ON pr.id = a.prize_id
    ORDER BY a.turn_no
  `);
  assert.deepEqual(assignments.map((row) => row.name), EXPECTED_NAMES);
  assert.deepEqual(assignments.map((row) => row.unit), EXPECTED_UNITS);
  for (const row of assignments) {
    assert.equal(Number(row.prize_year), prewinnerIds.includes(row.participant_id) ? 2023 : 2026);
  }
  assert.equal(Number((await query('SELECT COUNT(DISTINCT prize_id) AS n FROM assignments'))[0].n), 9);
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM prizes WHERE `year` = 2023"))[0].n), 2);
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM prizes WHERE `year` = 2026"))[0].n), 7);

  assert.deepEqual(await getPublicState(), {
    status: 'running',
    drawn: 0,
    total: 9,
    runId: 1,
    variant: 'bola',
    nextUnit: EXPECTED_UNITS[0]
  });
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'event_start'"))[0].n), 1);
});

test('setelah start semua perubahan konfigurasi ditolak dan start kedua ditolak', async () => {
  await configureNine();
  await startEvent('admin', '127.0.0.1');

  const hukum = await participantByUnit('Fakultas Hukum');
  const ekonomi = await participantByUnit('Fakultas Ekonomi dan Bisnis');
  const teknik = await participantByUnit('Fakultas Teknik');

  await assert.rejects(
    addParticipant('Fakultas Tambahan', 'Nama Tambahan', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'CONFIG_LOCKED'
  );
  await assert.rejects(
    updateParticipant(ekonomi.id, 'Fakultas Ekonomi dan Bisnis', 'Nama Baru', 'admin', '127.0.0.1'),
    (error) => error.code === 'CONFIG_LOCKED'
  );
  await assert.rejects(
    setParticipantActive(hukum.id, true, 'admin', '127.0.0.1'),
    (error) => error.code === 'CONFIG_LOCKED'
  );
  await assert.rejects(
    removeParticipant(hukum.id, 'admin', '127.0.0.1'),
    (error) => error.code === 'CONFIG_LOCKED'
  );
  await assert.rejects(
    setPrewinners([ekonomi.id, teknik.id], 'admin', '127.0.0.1'),
    (error) => error.code === 'CONFIG_LOCKED'
  );
  await assert.rejects(
    startEvent('admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'EVENT_NOT_DRAFT'
  );

  assert.equal((await query('SELECT status FROM events WHERE id = 1'))[0].status, 'running');
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM assignments'))[0].n), 9);
});

test('startEvent menolak prewinner nonaktif meski jumlah peserta aktif tetap 9', async () => {
  await configureNine();
  const hukum = await participantByUnit('Fakultas Hukum');
  const teknik = await participantByUnit('Fakultas Teknik');
  await query('DELETE FROM prewinners');
  await query(
    'INSERT INTO prewinners (participant_id, prize_year) VALUES (?, 2023), (?, 2023)',
    [hukum.id, teknik.id]
  );

  await assert.rejects(
    startEvent('admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'INVALID_PREWINNER_COUNT'
  );
  assert.equal((await query('SELECT status FROM events WHERE id = 1'))[0].status, 'draft');
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM assignments'))[0].n), 0);
});

test('startEvent menolak peserta aktif yang belum memiliki Nama', async () => {
  for (const unit of ['Fakultas Hukum', 'Fakultas Psikologi']) {
    const participant = await participantByUnit(unit);
    await setParticipantActive(participant.id, false, 'admin', '127.0.0.1');
  }
  const kedokteran = await participantByUnit('Fakultas Kedokteran');
  const ekonomi = await participantByUnit('Fakultas Ekonomi dan Bisnis');
  await setPrewinners([kedokteran.id, ekonomi.id], 'admin', '127.0.0.1');

  await assert.rejects(
    startEvent('admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'MISSING_PARTICIPANT_NAME'
  );
  assert.equal((await query('SELECT status FROM events WHERE id = 1'))[0].status, 'draft');
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM assignments'))[0].n), 0);
});

test('spin menjalankan 9 undian sesuai urutan, menutup acara, dan menyusun ringkasan', async () => {
  await startConfiguredEvent();

  for (let i = 0; i < 9; i += 1) {
    const result = await spin({
      runId: 1,
      expectedDrawn: i,
      actor: 'front',
      ip: '127.0.0.1'
    });
    assert.equal(Object.hasOwn(result.winner, 'name'), false);
    assert.equal(result.winner.unit, EXPECTED_UNITS[i]);
    assert.equal(result.winner.year, EXPECTED_YEARS[i]);
    assert.equal(result.winner.label, `Mobil ${EXPECTED_YEARS[i]}`);
    assert.equal(result.drawn, i + 1);
    assert.equal(result.total, 9);
    assert.equal(result.finished, i === 8);
    assert.equal(result.nextUnit, i < 8 ? EXPECTED_UNITS[i + 1] : null);
    if (i < 8) assert.equal(await getSummary(), null);
  }

  const event = (await query('SELECT status, finished_at FROM events WHERE id = 1'))[0];
  assert.equal(event.status, 'finished');
  assert.match(event.finished_at, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  assert.deepEqual(await getPublicState(), {
    status: 'finished',
    drawn: 9,
    total: 9,
    runId: 1,
    variant: 'bola',
    nextUnit: null
  });

  const summary = await getSummary();
  assert.equal(summary.winners.length, 9);
  assert.ok(summary.winners.every((winner) => !Object.hasOwn(winner, 'name')));
  assert.deepEqual(summary.winners.map((winner) => winner.unit), EXPECTED_UNITS);
  assert.deepEqual(summary.winners.map((winner) => winner.year), EXPECTED_YEARS);
  assert.deepEqual(summary.winners.map((winner) => winner.turnNo), [1, 2, 3, 4, 5, 6, 7, 8, 9]);

  const results = await listResults();
  assert.equal(results.length, 9);
  assert.equal(results[0].name, EXPECTED_NAMES[0]);
  assert.equal(results[0].unit, EXPECTED_UNITS[0]);
  assert.match(results[0].drawnAt, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'spin'"))[0].n), 9);
});

test('spin menolak state basi dan dua spin bersamaan hanya menghasilkan satu draw', async () => {
  await startConfiguredEvent();

  await assert.rejects(
    spin({ runId: 1, expectedDrawn: 1, actor: 'front', ip: '127.0.0.1' }),
    (error) => error instanceof DomainError && error.status === 409 && error.code === 'STALE_STATE'
  );
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 0);

  const outcomes = await Promise.allSettled([
    spin({ runId: 1, expectedDrawn: 0, actor: 'front', ip: '127.0.0.1' }),
    spin({ runId: 1, expectedDrawn: 0, actor: 'front', ip: '127.0.0.1' })
  ]);
  const fulfilled = outcomes.filter((outcome) => outcome.status === 'fulfilled');
  const rejected = outcomes.filter((outcome) => outcome.status === 'rejected');
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.ok(rejected[0].reason instanceof DomainError);
  assert.equal(rejected[0].reason.status, 409);
  assert.equal(rejected[0].reason.code, 'STALE_STATE');
  assert.equal(Object.hasOwn(fulfilled[0].value.winner, 'name'), false);
  assert.equal(fulfilled[0].value.winner.unit, EXPECTED_UNITS[0]);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 1);

  await assert.rejects(
    spin({ runId: 1, expectedDrawn: 0, actor: 'front', ip: '127.0.0.1' }),
    (error) => error.code === 'STALE_STATE'
  );
  await assert.rejects(
    spin({ runId: 999, expectedDrawn: 1, actor: 'front', ip: '127.0.0.1' }),
    (error) => error.code === 'STALE_STATE'
  );
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 1);
});

test('spin ditolak sebelum acara dimulai dan sesudah selesai', async () => {
  await assert.rejects(
    spin({ runId: 1, expectedDrawn: 0, actor: 'front', ip: '127.0.0.1' }),
    (error) => error instanceof DomainError && error.code === 'STALE_STATE'
  );

  await startConfiguredEvent();
  for (let i = 0; i < 9; i += 1) {
    await spin({ runId: 1, expectedDrawn: i, actor: 'front', ip: '127.0.0.1' });
  }
  await assert.rejects(
    spin({ runId: 1, expectedDrawn: 9, actor: 'front', ip: '127.0.0.1' }),
    (error) => error instanceof DomainError && error.code === 'STALE_STATE'
  );
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 9);
});

test('undoLastDraw membatalkan draw terakhir, membuka kembali acara, dan dapat diputar ulang', async () => {
  await startConfiguredEvent();
  for (let i = 0; i < 9; i += 1) {
    await spin({ runId: 1, expectedDrawn: i, actor: 'front', ip: '127.0.0.1' });
  }

  const undone = await undoLastDraw('admin', '127.0.0.1');
  assert.equal(undone.removed.name, EXPECTED_NAMES[8]);
  assert.equal(undone.removed.unit, EXPECTED_UNITS[8]);
  assert.equal(undone.removed.turnNo, 9);
  assert.equal((await getPublicState()).nextUnit, EXPECTED_UNITS[8]);
  const event = (await query('SELECT status, finished_at FROM events WHERE id = 1'))[0];
  assert.equal(event.status, 'running');
  assert.equal(event.finished_at, null);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 8);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM assignments'))[0].n), 9);
  assert.equal(await getSummary(), null);

  const replay = await spin({ runId: 1, expectedDrawn: 8, actor: 'front', ip: '127.0.0.1' });
  assert.equal(Object.hasOwn(replay.winner, 'name'), false);
  assert.equal(replay.winner.unit, EXPECTED_UNITS[8]);
  assert.equal(replay.finished, true);
  assert.equal(replay.nextUnit, null);
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'event_undo'"))[0].n), 1);
});

test('undoLastDraw menolak bila belum ada draw', async () => {
  await startConfiguredEvent();
  await assert.rejects(
    undoLastDraw('admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'NO_DRAWS'
  );
});

test('resetEvent membersihkan hasil dan assignment tetapi mempertahankan peserta, prewinner, dan audit', async () => {
  await startConfiguredEvent();
  for (let i = 0; i < 9; i += 1) {
    await spin({ runId: 1, expectedDrawn: i, actor: 'front', ip: '127.0.0.1' });
  }
  const auditBefore = Number((await query('SELECT COUNT(*) AS n FROM audit_logs'))[0].n);

  const reset = await resetEvent('admin', '127.0.0.1');
  assert.equal(reset.removedDraws, 9);
  const event = (await query('SELECT status, started_at, finished_at FROM events WHERE id = 1'))[0];
  assert.equal(event.status, 'draft');
  assert.equal(event.started_at, null);
  assert.equal(event.finished_at, null);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 0);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM assignments'))[0].n), 0);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM participants WHERE active = 1'))[0].n), 9);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM prewinners'))[0].n), 2);
  assert.equal(Number((await query('SELECT COUNT(*) AS n FROM audit_logs'))[0].n), auditBefore + 1);
  assert.equal(await getSummary(), null);
  assert.deepEqual(await getPublicState(), {
    status: 'draft',
    drawn: 0,
    total: 9,
    runId: 1,
    variant: 'bola',
    nextUnit: null
  });
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'event_reset'"))[0].n), 1);

  const restarted = await startEvent('admin', '127.0.0.1');
  assert.equal(restarted.runId, 2);
  assert.equal((await query('SELECT status FROM events WHERE id = 1'))[0].status, 'running');
});

test('API publik hanya mengirim state terbatas dengan Unit Kerja giliran berikutnya', async () => {
  await startConfiguredEvent();
  await withServer(async (baseUrl) => {
    const stateResponse = await fetch(`${baseUrl}/api/state`);
    assert.equal(stateResponse.status, 200);
    assert.equal(stateResponse.headers.get('cache-control'), 'no-store');
    const state = await stateResponse.json();
    assert.deepEqual(state, {
      status: 'running',
      drawn: 0,
      total: 9,
      runId: 1,
      variant: 'bola',
      nextUnit: EXPECTED_UNITS[0]
    });
    assert.deepEqual(Object.keys(state).sort(), [
      'drawn',
      'nextUnit',
      'runId',
      'status',
      'total',
      'variant'
    ]);
    const stateText = JSON.stringify(state);
    for (const value of EXPECTED_NAMES) {
      assert.equal(stateText.includes(value), false);
    }
    assert.equal(/2023|2026/.test(stateText), false);
    assert.equal(state.nextUnit, EXPECTED_UNITS[0]);
    for (const value of Object.values(state)) {
      if (typeof value !== 'string') continue;
      for (const unit of EXPECTED_UNITS.slice(1)) {
        assert.equal(value === unit, false);
      }
    }

    const summaryResponse = await fetch(`${baseUrl}/api/summary`);
    assert.equal(summaryResponse.status, 409);
    assert.equal(summaryResponse.headers.get('cache-control'), 'no-store');
    const summaryBody = await summaryResponse.json();
    assert.equal(summaryBody.code, 'NOT_FINISHED');
    for (const value of [...EXPECTED_NAMES, ...EXPECTED_UNITS]) {
      assert.equal(JSON.stringify(summaryBody).includes(value), false);
    }
  });
});

test('API spin memvalidasi content-type dan origin, menolak state basi, lalu summary tersedia', async () => {
  await startConfiguredEvent();
  await withServer(async (baseUrl) => {
    const wrongType = await fetch(`${baseUrl}/api/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'runId=1&expectedDrawn=0'
    });
    assert.equal(wrongType.status, 415);
    assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 0);

    const crossOrigin = await fetch(`${baseUrl}/api/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ runId: 1, expectedDrawn: 0 })
    });
    assert.equal(crossOrigin.status, 403);
    assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 0);

    const invalidBody = await fetch(`${baseUrl}/api/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId: 1 })
    });
    assert.equal(invalidBody.status, 400);
    assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 0);

    const spinResponse = await fetch(`${baseUrl}/api/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId: 1, expectedDrawn: 0 })
    });
    assert.equal(spinResponse.status, 200);
    assert.equal(spinResponse.headers.get('cache-control'), 'no-store');
    const spinBody = await spinResponse.json();
    assert.equal(Object.hasOwn(spinBody.winner, 'name'), false);
    assert.equal(spinBody.winner.unit, EXPECTED_UNITS[0]);
    assert.equal(spinBody.winner.year, EXPECTED_YEARS[0]);
    assert.equal(spinBody.drawn, 1);
    assert.equal(spinBody.finished, false);
    assert.equal(spinBody.nextUnit, EXPECTED_UNITS[1]);
    assert.deepEqual(Object.keys(spinBody).sort(), [
      'drawn',
      'finished',
      'nextUnit',
      'total',
      'winner'
    ]);
    for (const name of EXPECTED_NAMES) {
      assert.equal(JSON.stringify(spinBody).includes(name), false);
    }

    const staleResponse = await fetch(`${baseUrl}/api/spin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId: 1, expectedDrawn: 0 })
    });
    assert.equal(staleResponse.status, 409);
    assert.equal((await staleResponse.json()).code, 'STALE_STATE');
    assert.equal(Number((await query('SELECT COUNT(*) AS n FROM draws'))[0].n), 1);

    for (let i = 1; i < 9; i += 1) {
      await spin({ runId: 1, expectedDrawn: i, actor: 'front', ip: '127.0.0.1' });
    }

    const summaryResponse = await fetch(`${baseUrl}/api/summary`);
    assert.equal(summaryResponse.status, 200);
    assert.equal(summaryResponse.headers.get('cache-control'), 'no-store');
    const summary = await summaryResponse.json();
    assert.equal(summary.winners.length, 9);
    assert.ok(summary.winners.every((winner) => !Object.hasOwn(winner, 'name')));
    assert.deepEqual(summary.winners.map((winner) => winner.unit), EXPECTED_UNITS);
    for (const name of EXPECTED_NAMES) {
      assert.equal(JSON.stringify(summary).includes(name), false);
    }

    const missingResponse = await fetch(`${baseUrl}/api/tidak-ada`);
    assert.equal(missingResponse.status, 404);
    assert.match(missingResponse.headers.get('content-type'), /application\/json/);
  });
});

test('aset front tidak memuat nama peserta, urutan, atau tahun hadiah', async () => {
  const resource = (relativePath) => readFile(new URL(`../public/${relativePath}`, import.meta.url), 'utf8');
  const html = await resource('index.html');
  const cssFiles = await Promise.all([resource('style.css'), resource('variants.css')]);
  const variantFiles = (await readdir(new URL('../public/js/variants/', import.meta.url)))
    .filter((file) => file.endsWith('.js'))
    .sort();
  assert.deepEqual(variantFiles, [
    '_shared.js',
    'amplop.js',
    'bola.js',
    'brankas.js',
    'domino.js',
    'index.js',
    'kartu.js',
    'marmer.js',
    'nota.js',
    'papan.js',
    'roda-lambat.js',
    'roda.js',
    'tipografi.js',
    'tirai.js'
  ]);
  const jsFiles = await Promise.all([
    resource('js/front.js'),
    resource('js/confetti.js'),
    ...variantFiles.map((file) => resource(`js/variants/${file}`))
  ]);
  const allSources = [html, ...cssFiles, ...jsFiles];

  const sensitiveValues = [...ALL_UNITS, ...Object.values(FIXTURE_NAMES)];
  for (const name of sensitiveValues) {
    for (const source of allSources) {
      assert.equal(source.includes(name), false, `Nama "${name}" bocor di aset front.`);
    }
  }
  for (const source of [html, ...jsFiles]) {
    assert.equal(source.includes('Mobil 2023'), false);
    assert.equal(source.includes('Mobil 2026'), false);
    assert.equal(/2023|2026/.test(source), false);
  }
  for (const file of ['motifs/seal-rosette.svg', 'motifs/kartu-back.svg']) {
    const motif = await resource(`img/${file}`);
    assert.equal(/<script|<foreignObject|<image\b/i.test(motif), false, `${file} memuat elemen aktif.`);
    assert.equal(/(?:href|src)="https?:/i.test(motif), false, `${file} memuat referensi eksternal.`);
  }
  const rodaSource = await resource('js/variants/roda.js');
  assert.equal(rodaSource.includes('roda-plaque'), false, 'Plakat Roda sudah dihapus.');
  assert.equal(rodaSource.includes('Roda Undian Lambat'), false, 'Judul rail Roda Lambat sudah dihapus.');
  assert.match(html, /href="\/variants\.css"/);
  assert.match(html, /src="\/js\/front\.js"/);
  assert.equal(/https?:\/\//.test(html), false, 'Front tidak boleh memuat aset dari CDN eksternal.');
});

test('halaman front disajikan dengan header keamanan dan aset yang benar', async () => {
  await withServer(async (baseUrl) => {
    const page = await fetch(`${baseUrl}/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.ok(page.headers.get('content-security-policy'));
    const html = await page.text();
    assert.match(html, /Undian Kendaraan Dinas/);
    assert.match(html, /Seremoni Undian/);
    assert.doesNotMatch(html, /Undian Hadiah|Seremoni Undian Hadiah/);
    assert.match(html, /id="resultHadiah"/);
    assert.doesNotMatch(html, /Jeda animasi|pauseButton/);
    assert.match(html, /class="result-prize-model"/);
    assert.match(html, /class="result-prize-year"/);
    assert.ok(html.indexOf('id="resultPrize"') > 0 && html.indexOf('id="resultPrize"') < html.indexOf('id="resultFaculty"'));
    assert.doesNotMatch(html, /roundFaculty|round-faculty/);
    for (const value of [...ALL_UNITS, ...Object.values(FIXTURE_NAMES)]) {
      assert.equal(html.includes(value), false);
    }

    for (const assetPath of [
      '/style.css',
      '/variants.css',
      '/js/front.js',
      '/js/confetti.js',
      '/js/variants/index.js',
      '/js/variants/_shared.js',
      '/js/variants/bola.js',
      '/js/variants/papan.js',
      '/js/variants/amplop.js',
      '/js/variants/kartu.js',
      '/js/variants/marmer.js',
      '/js/variants/brankas.js',
      '/js/variants/tirai.js',
      '/js/variants/nota.js',
      '/js/variants/tipografi.js',
      '/js/variants/domino.js',
      '/js/variants/roda-lambat.js',
      '/js/variants/roda.js',
      '/fonts/sora-latin-400-700.woff2',
      '/fonts/dm-sans-latin-400-700.woff2',
      '/fonts/ibm-plex-mono-latin-400.woff2',
      '/fonts/ibm-plex-mono-latin-600.woff2',
      '/fonts/cormorant-garamond-latin-400-700.woff2',
      '/img/variants/bola.svg',
      '/img/variants/papan.svg',
      '/img/variants/amplop.svg',
      '/img/variants/kartu.svg',
      '/img/variants/marmer.svg',
      '/img/variants/brankas.svg',
      '/img/variants/tirai.svg',
      '/img/variants/nota.svg',
      '/img/variants/tipografi.svg',
      '/img/variants/domino.svg',
      '/img/variants/roda-lambat.svg',
      '/img/variants/roda.svg',
      '/img/stage-orbit.svg',
      '/img/motifs/seal-rosette.svg',
      '/img/motifs/kartu-back.svg',
      '/img/logo-unjani.png',
      '/img/favicon.png'
    ]) {
      const asset = await fetch(`${baseUrl}${assetPath}`);
      assert.equal(asset.status, 200, assetPath);
    }
  });
});

test('admin dilindungi login dan form login memiliki sesi, CSRF, dan cookie aman', async () => {
  await seedTestAdmin();
  await withServer(async (baseUrl) => {
    const unauthenticated = await fetch(`${baseUrl}/admin`, { redirect: 'manual' });
    assert.equal(unauthenticated.status, 302);
    assert.equal(unauthenticated.headers.get('location'), '/admin/login');

    const form = await openLoginForm(baseUrl);
    assert.equal(form.response.status, 200);
    assert.equal(form.response.headers.get('cache-control'), 'no-store');
    assert.match(form.html, /Masuk Admin/);
    assert.match(form.cookie, /=.+/);
    assert.match(form.csrfToken, /^[0-9a-f]{64}$/);
    assert.match(form.rawCookie, /HttpOnly/i);
    assert.match(form.rawCookie, /SameSite=Lax/i);

    const withoutCsrf = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: form.cookie
      },
      body: new URLSearchParams({
        username: TEST_ADMIN_USERNAME,
        password: TEST_ADMIN_PASSWORD
      })
    });
    assert.equal(withoutCsrf.status, 403);
  });
});

test('login admin berhasil, dashboard terlindungi, logout menghapus sesi, dan audit tercatat', async () => {
  await seedTestAdmin();
  await withServer(async (baseUrl) => {
    const form = await openLoginForm(baseUrl);

    const failedLogin = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: form.cookie
      },
      body: new URLSearchParams({
        username: TEST_ADMIN_USERNAME,
        password: 'password-salah',
        _csrf: form.csrfToken
      })
    });
    assert.equal(failedLogin.status, 401);
    const failedHtml = await failedLogin.text();
    assert.match(failedHtml, /Username atau password salah/);
    assert.equal(
      Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'login_failed'"))[0].n),
      1
    );

    const successfulLogin = await fetch(`${baseUrl}/admin/login`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: form.cookie
      },
      body: new URLSearchParams({
        username: TEST_ADMIN_USERNAME,
        password: TEST_ADMIN_PASSWORD,
        _csrf: form.csrfToken
      })
    });
    assert.equal(successfulLogin.status, 303);
    assert.equal(successfulLogin.headers.get('location'), '/admin');
    const adminCookie = sessionCookie(successfulLogin) || form.cookie;
    assert.match(adminCookie, /=.+/);

    const dashboard = await fetch(`${baseUrl}/admin`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.headers.get('cache-control'), 'no-store');
    const dashboardHtml = await dashboard.text();
    assert.match(dashboardHtml, /Dashboard Admin/);
    const dashboardCsrf = dashboardHtml.match(/name="_csrf" value="([^"]+)"/)?.[1] || '';
    assert.match(dashboardCsrf, /^[0-9a-f]{64}$/);

    const logout = await fetch(`${baseUrl}/admin/logout`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: adminCookie
      },
      body: new URLSearchParams({ _csrf: dashboardCsrf })
    });
    assert.equal(logout.status, 303);
    assert.equal(logout.headers.get('location'), '/admin/login');

    const afterLogout = await fetch(`${baseUrl}/admin`, {
      redirect: 'manual',
      headers: { Cookie: adminCookie }
    });
    assert.equal(afterLogout.status, 302);
    assert.equal(afterLogout.headers.get('location'), '/admin/login');

    assert.equal(
      Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'login_success'"))[0].n),
      1
    );
    assert.equal(
      Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'logout'"))[0].n),
      1
    );
  });
});

test('admin memilih tampilan layar depan lewat form, memvalidasi, dan mencatat audit', async () => {
  await seedTestAdmin();
  await withServer(async (baseUrl) => {
    const session = await adminLogin(baseUrl);
    assert.match(session.html, /Tampilan Layar Depan/);
    assert.match(session.html, /Roda Undian/);
    assert.match(session.html, /\/img\/variants\/roda\.svg/);
    assert.match(session.html, /name="variant" value="bola" checked/);

    const withoutCsrf = await fetch(`${baseUrl}/admin/settings/variant`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: session.cookie
      },
      body: new URLSearchParams({ variant: 'roda' })
    });
    assert.equal(withoutCsrf.status, 403);

    const saved = await fetch(`${baseUrl}/admin/settings/variant`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: session.cookie
      },
      body: new URLSearchParams({ variant: 'roda', _csrf: session.csrf })
    });
    assert.equal(saved.status, 303);
    assert.equal(saved.headers.get('location'), '/admin#tampilan');
    assert.equal((await getPublicState()).variant, 'roda');

    const invalid = await fetch(`${baseUrl}/admin/settings/variant`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: session.cookie
      },
      body: new URLSearchParams({ variant: 'tidak-ada', _csrf: session.csrf })
    });
    assert.equal(invalid.status, 303);
    assert.equal((await getPublicState()).variant, 'roda');

    const adminPage = await fetch(`${baseUrl}/admin`, {
      headers: { Cookie: session.cookie }
    });
    const html = await adminPage.text();
    assert.match(html, /Tampilan undian tidak dikenal/);
    assert.match(html, /Sedang dipakai/);
    assert.match(html, /11 · Roda Undian/);
    assert.match(html, /name="variant" value="roda" checked/);

    const publicState = await fetch(`${baseUrl}/api/state`);
    const state = await publicState.json();
    assert.equal(state.variant, 'roda');
    assert.equal(JSON.stringify(state).includes('Roda'), false);

    assert.equal(
      Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'variant_set'"))[0].n),
      1
    );
  });
});

test('getAdminPageData memuat data draft dan menghitung kesiapan mulai', async () => {
  const initial = await getAdminPageData();
  assert.equal(initial.event.status, 'draft');
  assert.equal(initial.activeCount, 11);
  assert.equal(initial.requiredActive, 9);
  assert.equal(initial.canStart, false);
  assert.equal(initial.prewinnerReady, false);
  assert.equal(initial.missingNameCount, 11);
  assert.deepEqual(initial.monitor, []);
  assert.equal(initial.prizesByYear.reduce((sum, prize) => sum + prize.total, 0), 9);
  assert.equal(initial.displayVariant, 'bola');
  assert.equal(initial.variantOptions.length, 12);

  await configureNine();
  const configured = await getAdminPageData();
  assert.equal(configured.activeCount, 9);
  assert.equal(configured.prewinners.length, 2);
  assert.equal(configured.prewinnerReady, true);
  assert.equal(configured.canStart, true);
  assert.equal(configured.missingNameCount, 0);
  assert.deepEqual(configured.order.map((row) => row.name), EXPECTED_NAMES);
  assert.deepEqual(configured.order.map((row) => row.unit), EXPECTED_UNITS);
  assert.deepEqual(configured.order.map((row) => row.turnNo), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const prewinnerNames = configured.order.filter((row) => row.prewinner).map((row) => row.name).sort();
  assert.deepEqual(prewinnerNames, ['Budi Santoso', 'Kartika Sari']);
});

test('data admin dan monitor mengikuti hasil undian yang tersimpan', async () => {
  await startConfiguredEvent();
  let data = await getAdminPageData();
  assert.equal(data.event.status, 'running');
  assert.equal(data.monitor.length, 9);
  assert.ok(data.monitor.every((row) => row.drawn === false));

  await spin({ runId: 1, expectedDrawn: 0, actor: 'front', ip: '127.0.0.1' });
  data = await getAdminPageData();
  assert.equal(data.drawn, 1);
  assert.equal(data.remainingTotal, 8);
  assert.equal(data.monitor[0].drawn, true);
  assert.equal(data.monitor[0].name, EXPECTED_NAMES[0]);
  assert.equal(data.monitor[0].unit, EXPECTED_UNITS[0]);
  assert.equal(data.monitor[0].label, 'Mobil 2023');
  assert.equal(data.monitor[0].prewinner, true);
  assert.match(data.monitor[0].drawnAt, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

  const live = await getMonitorData();
  assert.equal(live.status, 'running');
  assert.equal(live.drawn, 1);
  assert.equal(live.remainingTotal, 8);
  assert.equal(live.monitor[0].drawn, true);
  assert.equal(live.prizesByYear.find((prize) => prize.year === 2023).remaining, 1);
  assert.equal(live.prizesByYear.find((prize) => prize.year === 2026).remaining, 7);
});

test('form admin menambah peserta dengan CSRF dan monitor.json terlindungi', async () => {
  await seedTestAdmin();
  await withServer(async (baseUrl) => {
    const unauthMonitor = await fetch(`${baseUrl}/admin/monitor.json`, { redirect: 'manual' });
    assert.equal(unauthMonitor.status, 401);

    const session = await adminLogin(baseUrl);
    assert.equal(session.dashboardStatus, 200);
    assert.match(session.html, /Dashboard Admin/);

    const withoutCsrf = await fetch(`${baseUrl}/admin/participants`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: session.cookie
      },
      body: new URLSearchParams({
        unit: 'Fakultas Tanpa Token',
        name: 'Nama Tanpa Token'
      })
    });
    assert.equal(withoutCsrf.status, 403);

    const added = await fetch(`${baseUrl}/admin/participants`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: session.cookie
      },
      body: new URLSearchParams({
        unit: 'Fakultas Tambahan',
        name: 'Nama Tambahan',
        _csrf: session.csrf
      })
    });
    assert.equal(added.status, 303);
    assert.equal(added.headers.get('location'), '/admin#peserta');
    assert.equal(
      (await query('SELECT name FROM participants WHERE unit = ?', ['Fakultas Tambahan']))[0].name,
      'Nama Tambahan'
    );
    assert.equal(
      (await query('SELECT COUNT(*) AS n FROM participants WHERE unit = ?', ['Fakultas Tambahan']))[0].n,
      1
    );
    assert.equal(
      Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'participant_add'"))[0].n),
      1
    );

    const monitor = await fetch(`${baseUrl}/admin/monitor.json`, {
      headers: { Cookie: session.cookie }
    });
    assert.equal(monitor.status, 200);
    assert.match(monitor.headers.get('content-type'), /application\/json/);
    const payload = await monitor.json();
    assert.equal(payload.status, 'draft');
    assert.equal(payload.drawn, 0);
    assert.deepEqual(payload.monitor, []);
  });
});

test('export CSV admin berisi hasil terbaru dan mencatat audit', async () => {
  await seedTestAdmin();
  await startConfiguredEvent();
  for (let i = 0; i < 9; i += 1) {
    await spin({ runId: 1, expectedDrawn: i, actor: 'front', ip: '127.0.0.1' });
  }
  await withServer(async (baseUrl) => {
    const session = await adminLogin(baseUrl);
    assert.equal(session.dashboardStatus, 200);
    const exportResponse = await fetch(`${baseUrl}/admin/export.csv`, {
      headers: { Cookie: session.cookie }
    });
    assert.equal(exportResponse.status, 200);
    assert.match(exportResponse.headers.get('content-type'), /text\/csv/);
    assert.match(exportResponse.headers.get('content-disposition'), /attachment; filename="hasil-undian-/);
    const csv = await exportResponse.text();
    assert.match(csv, /No,Unit Kerja,Nama,Hadiah,Tahun,Waktu/);
    assert.match(csv, /1,Fakultas Ekonomi dan Bisnis,Kartika Sari,Mobil 2023,2023/);
    assert.match(csv, /5,Fakultas Kedokteran,Budi Santoso,Mobil 2023,2023/);
    assert.equal(
      Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'export_csv'"))[0].n),
      1
    );
  });
});
