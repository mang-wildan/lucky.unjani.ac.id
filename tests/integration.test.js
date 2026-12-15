import 'dotenv/config';
import test, { beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

const testDbName = process.env.TEST_DB_NAME || 'unjani_undian_test';
if (!testDbName.endsWith('_test')) {
  throw new Error('TEST_DB_NAME wajib berakhiran _test.');
}
process.env.DB_NAME = testDbName;

const { resetTestDb, closeTestDb } = await import('./helpers.js');
const {
  addParticipant,
  renameParticipant,
  setParticipantActive,
  removeParticipant,
  setPrewinners,
  startEvent,
  getPublicState
} = await import('../src/draw.js');
const { cleanName, DomainError } = await import('../src/validate.js');
const { query, closePool } = await import('../src/db.js');

beforeEach(async () => {
  await resetTestDb();
});

after(async () => {
  await closePool();
  await closeTestDb();
});

async function participantByName(name) {
  const rows = await query('SELECT id, name, active FROM participants WHERE name = ?', [name]);
  return rows[0];
}

const NINE_ACTIVE = [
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
  for (const name of ['Fakultas Hukum', 'Fakultas Psikologi']) {
    const participant = await participantByName(name);
    await setParticipantActive(participant.id, false, 'admin', '127.0.0.1');
  }
  const prewinnerIds = [];
  for (const name of ['Fakultas Ekonomi dan Bisnis', 'Fakultas Teknik']) {
    prewinnerIds.push((await participantByName(name)).id);
  }
  await setPrewinners(prewinnerIds, 'admin', '127.0.0.1');
  return prewinnerIds;
}

test('cleanName merapikan spasi dan menolak input tidak valid', () => {
  assert.equal(cleanName('  Fakultas   Hukum  '), 'Fakultas Hukum');
  assert.throws(() => cleanName(''), (error) => error instanceof DomainError && error.code === 'INVALID_NAME');
  assert.throws(() => cleanName('Fakultas\nHukum'), (error) => error instanceof DomainError);
  assert.throws(() => cleanName('x'.repeat(101)), (error) => error instanceof DomainError);
});

test('addParticipant merapikan nama, menolak duplikat case-insensitive, dan mencatat audit', async () => {
  const beforeCount = Number((await query('SELECT COUNT(*) AS n FROM participants'))[0].n);

  const newId = await addParticipant('  Fakultas   Baru  ', 'admin', '127.0.0.1');
  assert.ok(Number.isInteger(newId));
  const added = await participantByName('Fakultas Baru');
  assert.equal(added.name, 'Fakultas Baru');
  assert.equal(Number(added.active), 1);

  await assert.rejects(
    addParticipant('fakultas baru', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'DUPLICATE_NAME'
  );

  const afterCount = Number((await query('SELECT COUNT(*) AS n FROM participants'))[0].n);
  assert.equal(afterCount, beforeCount + 1);

  const logs = await query("SELECT actor, ip FROM audit_logs WHERE action = 'participant_add'");
  assert.equal(logs.length, 1);
  assert.equal(logs[0].actor, 'admin');
  assert.equal(logs[0].ip, '127.0.0.1');
});

test('renameParticipant memperbarui nama dan menolak nama duplikat atau peserta tidak dikenal', async () => {
  const teknik = await participantByName('Fakultas Teknik');
  await renameParticipant(teknik.id, 'Fakultas Teknik Uji', 'admin', '127.0.0.1');
  assert.equal((await participantByName('Fakultas Teknik Uji')).id, teknik.id);

  await assert.rejects(
    renameParticipant(teknik.id, 'Fakultas Hukum', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'DUPLICATE_NAME'
  );
  await assert.rejects(
    renameParticipant(999999, 'Nama Baru', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'PARTICIPANT_NOT_FOUND'
  );
  await assert.rejects(
    renameParticipant(teknik.id, '   ', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'INVALID_NAME'
  );

  const logs = await query("SELECT actor FROM audit_logs WHERE action = 'participant_update'");
  assert.equal(logs.length, 1);
  assert.equal(logs[0].actor, 'admin');
});

test('setParticipantActive dan removeParticipant mengubah data serta mencatat audit', async () => {
  const hukum = await participantByName('Fakultas Hukum');

  await setParticipantActive(hukum.id, false, 'admin', '127.0.0.1');
  assert.equal(Number((await participantByName('Fakultas Hukum')).active), 0);
  await setParticipantActive(hukum.id, true, 'admin', '127.0.0.1');
  assert.equal(Number((await participantByName('Fakultas Hukum')).active), 1);

  await removeParticipant(hukum.id, 'admin', '127.0.0.1');
  assert.equal(await participantByName('Fakultas Hukum'), undefined);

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
  const hukum = await participantByName('Fakultas Hukum');
  const teknik = await participantByName('Fakultas Teknik');
  const psikologi = await participantByName('Fakultas Psikologi');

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
  const hukum = await participantByName('Fakultas Hukum');
  const teknik = await participantByName('Fakultas Teknik');
  await setPrewinners([hukum.id, teknik.id], 'admin', '127.0.0.1');

  await removeParticipant(teknik.id, 'admin', '127.0.0.1');
  const remaining = await query('SELECT participant_id FROM prewinners');
  assert.deepEqual(remaining.map((row) => row.participant_id), [hukum.id]);
});

test('startEvent menolak peserta aktif yang bukan 9 atau prewinner yang belum 2 tanpa assignment parsial', async () => {
  await assert.rejects(
    startEvent('admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'INVALID_ACTIVE_COUNT'
  );

  for (const name of ['Fakultas Hukum', 'Fakultas Psikologi']) {
    const participant = await participantByName(name);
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

test('startEvent membekukan urutan A-Z dan memetakan prewinner ke Mobil 2023', async () => {
  const prewinnerIds = await configureNine();
  const started = await startEvent('admin', '127.0.0.1');
  assert.equal(started.runId, 1);

  const event = (await query('SELECT status, run_no, started_at, finished_at FROM events WHERE id = 1'))[0];
  assert.equal(event.status, 'running');
  assert.equal(Number(event.run_no), 1);
  assert.match(event.started_at, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  assert.equal(event.finished_at, null);

  const assignments = await query(`
    SELECT a.turn_no, a.participant_id, p.name, pr.year AS prize_year, pr.label, a.prize_id
    FROM assignments a
    JOIN participants p ON p.id = a.participant_id
    JOIN prizes pr ON pr.id = a.prize_id
    ORDER BY a.turn_no
  `);
  assert.deepEqual(assignments.map((row) => row.name), NINE_ACTIVE);
  for (const row of assignments) {
    assert.equal(Number(row.prize_year), prewinnerIds.includes(row.participant_id) ? 2023 : 2026);
  }
  assert.equal(Number((await query('SELECT COUNT(DISTINCT prize_id) AS n FROM assignments'))[0].n), 9);
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM prizes WHERE year = 2023"))[0].n), 2);
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM prizes WHERE year = 2026"))[0].n), 7);

  assert.deepEqual(await getPublicState(), { status: 'running', drawn: 0, total: 9, runId: 1 });
  assert.equal(Number((await query("SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'event_start'"))[0].n), 1);
});

test('setelah start semua perubahan konfigurasi ditolak dan start kedua ditolak', async () => {
  await configureNine();
  await startEvent('admin', '127.0.0.1');

  const hukum = await participantByName('Fakultas Hukum');
  const ekonomi = await participantByName('Fakultas Ekonomi dan Bisnis');
  const teknik = await participantByName('Fakultas Teknik');

  await assert.rejects(
    addParticipant('Fakultas Tambahan', 'admin', '127.0.0.1'),
    (error) => error instanceof DomainError && error.code === 'CONFIG_LOCKED'
  );
  await assert.rejects(
    renameParticipant(ekonomi.id, 'Nama Baru', 'admin', '127.0.0.1'),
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
  const hukum = await participantByName('Fakultas Hukum');
  const teknik = await participantByName('Fakultas Teknik');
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
