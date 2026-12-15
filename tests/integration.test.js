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
  setPrewinners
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
