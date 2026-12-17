import { query, execute, withTransaction, nowWib } from './db.js';
import {
  DomainError,
  cleanName,
  cleanUnit,
  parsePositiveInt,
  parseNonNegativeInt
} from './validate.js';
import {
  VARIANTS,
  DEFAULT_VARIANT_KEY,
  findVariant
} from '../public/js/variants/index.js';

const REQUIRED_ACTIVE_COUNT = 9;
const REQUIRED_PRIZE_COUNT = 9;
const REQUIRED_2023_PRIZES = 2;
const REQUIRED_2026_PRIZES = 7;
const REQUIRED_PREWINNER_COUNT = 2;

async function lockEvent(connection) {
  const [rows] = await connection.execute(
    'SELECT id, status, run_no FROM events WHERE id = 1 FOR UPDATE'
  );
  if (rows.length === 0) {
    throw new Error('Event belum diinisialisasi. Jalankan npm run db:setup.');
  }
  return rows[0];
}

async function requireDraft(connection) {
  const event = await lockEvent(connection);
  if (event.status !== 'draft') {
    throw new DomainError(
      'Data acara terkunci setelah undian dimulai. Reset acara terlebih dahulu.',
      409,
      'CONFIG_LOCKED'
    );
  }
  return event;
}

async function findParticipant(connection, id) {
  const [rows] = await connection.execute(
    'SELECT id, unit, name, active FROM participants WHERE id = ?',
    [id]
  );
  return rows[0] ?? null;
}

function participantLabel(participant) {
  const name = participant.name || 'Nama belum diisi';
  return `"${name}" (${participant.unit})`;
}

const AUDIT_INSERT = 'INSERT INTO audit_logs (actor, action, detail, ip, created_at) VALUES (?, ?, ?, ?, ?)';

function auditValues(actor, action, detail, ip) {
  return [String(actor || 'system').slice(0, 50), action, detail ?? null, ip ?? null, nowWib()];
}

async function audit(connection, actor, action, detail, ip) {
  await connection.execute(AUDIT_INSERT, auditValues(actor, action, detail, ip));
}

export async function logAudit(actor, action, detail, ip) {
  await execute(AUDIT_INSERT, auditValues(actor, action, detail, ip));
}

function duplicateUnitError(error, unit) {
  if (error.code === 'ER_DUP_ENTRY') {
    return new DomainError(`Unit kerja "${unit}" sudah terdaftar.`, 409, 'DUPLICATE_UNIT');
  }
  return error;
}

export async function addParticipant(unit, name, actor, ip) {
  const cleanUnitValue = cleanUnit(unit);
  const cleanNameValue = cleanName(name);
  return withTransaction(async (connection) => {
    await requireDraft(connection);
    const now = nowWib();
    let result;
    try {
      [result] = await connection.execute(
        'INSERT INTO participants (unit, name, active, created_at, updated_at) VALUES (?, ?, 1, ?, ?)',
        [cleanUnitValue, cleanNameValue, now, now]
      );
    } catch (error) {
      throw duplicateUnitError(error, cleanUnitValue);
    }
    await audit(
      connection,
      actor,
      'participant_add',
      `Menambah peserta ${participantLabel({ unit: cleanUnitValue, name: cleanNameValue })}.`,
      ip
    );
    return result.insertId;
  });
}

export async function updateParticipant(id, unit, name, actor, ip) {
  const participantId = parsePositiveInt(id);
  const cleanUnitValue = cleanUnit(unit);
  const cleanNameValue = cleanName(name);
  await withTransaction(async (connection) => {
    await requireDraft(connection);
    const participant = await findParticipant(connection, participantId);
    if (!participant) {
      throw new DomainError('Peserta tidak ditemukan.', 404, 'PARTICIPANT_NOT_FOUND');
    }
    if (participant.unit === cleanUnitValue && participant.name === cleanNameValue) return;
    try {
      await connection.execute(
        'UPDATE participants SET unit = ?, name = ?, updated_at = ? WHERE id = ?',
        [cleanUnitValue, cleanNameValue, nowWib(), participantId]
      );
    } catch (error) {
      throw duplicateUnitError(error, cleanUnitValue);
    }
    await audit(
      connection,
      actor,
      'participant_update',
      `Mengubah peserta ${participantLabel(participant)} menjadi ` +
        `${participantLabel({ unit: cleanUnitValue, name: cleanNameValue })}.`,
      ip
    );
  });
}

export async function setParticipantActive(id, active, actor, ip) {
  const participantId = parsePositiveInt(id);
  if (typeof active !== 'boolean') {
    throw new DomainError('Status aktif peserta tidak valid.', 400, 'INVALID_ACTIVE');
  }
  return withTransaction(async (connection) => {
    await requireDraft(connection);
    const participant = await findParticipant(connection, participantId);
    if (!participant) {
      throw new DomainError('Peserta tidak ditemukan.', 404, 'PARTICIPANT_NOT_FOUND');
    }
    if (Boolean(participant.active) === active) {
      return { prewinnerRemoved: false };
    }

    let prewinnerRemoved = false;
    await connection.execute(
      'UPDATE participants SET active = ?, updated_at = ? WHERE id = ?',
      [active ? 1 : 0, nowWib(), participantId]
    );
    if (!active) {
      const [deleted] = await connection.execute(
        'DELETE FROM prewinners WHERE participant_id = ?',
        [participantId]
      );
      prewinnerRemoved = deleted.affectedRows > 0;
    }

    const detail = `${active ? 'Mengaktifkan' : 'Menonaktifkan'} peserta ${participantLabel(participant)}.` +
      (prewinnerRemoved ? ' Pilihan Mobil 2023 peserta ini dihapus.' : '');
    await audit(
      connection,
      actor,
      active ? 'participant_activate' : 'participant_deactivate',
      detail,
      ip
    );
    return { prewinnerRemoved };
  });
}

export async function removeParticipant(id, actor, ip) {
  const participantId = parsePositiveInt(id);
  return withTransaction(async (connection) => {
    await requireDraft(connection);
    const participant = await findParticipant(connection, participantId);
    if (!participant) {
      throw new DomainError('Peserta tidak ditemukan.', 404, 'PARTICIPANT_NOT_FOUND');
    }
    const [prewinnerRows] = await connection.execute(
      'SELECT 1 FROM prewinners WHERE participant_id = ?',
      [participantId]
    );
    try {
      await connection.execute('DELETE FROM participants WHERE id = ?', [participantId]);
    } catch (error) {
      if (error.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new DomainError(
          'Peserta tidak dapat dihapus karena sudah terhubung dengan data undian.',
          409,
          'PARTICIPANT_IN_USE'
        );
      }
      throw error;
    }
    const detail = `Menghapus peserta ${participantLabel(participant)}.` +
      (prewinnerRows.length ? ' Pilihan Mobil 2023 peserta ini juga dihapus.' : '');
    await audit(connection, actor, 'participant_delete', detail, ip);
  });
}

export async function setPrewinners(ids, actor, ip) {
  if (!Array.isArray(ids)) {
    throw new DomainError('Pilih tepat dua peserta untuk Mobil 2023.', 400, 'PREWINNER_COUNT');
  }
  const participantIds = ids.map(parsePositiveInt);
  if (![0, 2].includes(participantIds.length) || new Set(participantIds).size !== participantIds.length) {
    throw new DomainError('Pilih tepat dua peserta berbeda untuk Mobil 2023.', 400, 'PREWINNER_COUNT');
  }

  await withTransaction(async (connection) => {
    await requireDraft(connection);
    const labels = [];
    if (participantIds.length === 2) {
      const [rows] = await connection.execute(
        'SELECT id, unit, name, active FROM participants WHERE id IN (?, ?)',
        participantIds
      );
      if (rows.length !== 2) {
        throw new DomainError('Salah satu peserta tidak ditemukan.', 404, 'PARTICIPANT_NOT_FOUND');
      }
      const inactive = rows.find((row) => !row.active);
      if (inactive) {
        throw new DomainError(
          `Peserta ${participantLabel(inactive)} tidak aktif sehingga tidak bisa dipilih.`,
          400,
          'PREWINNER_INACTIVE'
        );
      }
      labels.push(...rows.map(participantLabel).sort((a, b) => a.localeCompare(b, 'id')));
    }

    const [existing] = await connection.execute('SELECT COUNT(*) AS n FROM prewinners');
    await connection.execute('DELETE FROM prewinners');
    if (participantIds.length === 2) {
      const now = nowWib();
      for (const participantId of participantIds) {
        await connection.execute(
          'INSERT INTO prewinners (participant_id, prize_year, created_at) VALUES (?, 2023, ?)',
          [participantId, now]
        );
      }
      await audit(
        connection,
        actor,
        'prewinners_set',
        `Menetapkan Mobil 2023 (rahasia): ${labels.join(' dan ')}.`,
        ip
      );
    } else if (Number(existing[0].n) > 0) {
      await audit(connection, actor, 'prewinners_clear', 'Mengosongkan pilihan Mobil 2023.', ip);
    }
  });
}

export async function setDisplayVariant(value, actor, ip) {
  const variant = findVariant(value);
  if (!variant) {
    throw new DomainError('Tampilan undian tidak dikenal.', 400, 'INVALID_VARIANT');
  }
  return withTransaction(async (connection) => {
    await lockEvent(connection);
    const now = nowWib();
    await connection.execute(
      'UPDATE events SET display_variant = ?, updated_at = ? WHERE id = 1',
      [variant.key, now]
    );
    await audit(
      connection,
      actor,
      'variant_set',
      `Mengatur tampilan layar depan ke ${variant.id.padStart(2, '0')} ${variant.name}.`,
      ip
    );
    return { key: variant.key, id: variant.id, name: variant.name };
  });
}

export async function startEvent(actor, ip) {
  return withTransaction(async (connection) => {
    const event = await lockEvent(connection);
    if (event.status !== 'draft') {
      throw new DomainError(
        'Acara sudah dimulai atau selesai. Reset acara terlebih dahulu untuk memulai lagi.',
        409,
        'EVENT_NOT_DRAFT'
      );
    }

    const [activeParticipants] = await connection.execute(
      'SELECT id, unit, name FROM participants WHERE active = 1 ORDER BY unit, name'
    );
    if (activeParticipants.length !== REQUIRED_ACTIVE_COUNT) {
      throw new DomainError(
        `Jumlah peserta aktif harus tepat ${REQUIRED_ACTIVE_COUNT}; saat ini ${activeParticipants.length}.`,
        409,
        'INVALID_ACTIVE_COUNT'
      );
    }

    const [prizeRows] = await connection.execute(
      'SELECT id, label, `year`, unit_no FROM prizes ORDER BY `year`, unit_no'
    );
    const prizes2023 = prizeRows.filter((row) => Number(row.year) === 2023);
    const prizes2026 = prizeRows.filter((row) => Number(row.year) === 2026);
    if (
      prizeRows.length !== REQUIRED_PRIZE_COUNT ||
      prizes2023.length !== REQUIRED_2023_PRIZES ||
      prizes2026.length !== REQUIRED_2026_PRIZES
    ) {
      throw new DomainError(
        'Stok hadiah tidak sesuai. Dibutuhkan tepat 7 Mobil 2026 dan 2 Mobil 2023.',
        409,
        'INVALID_PRIZE_INVENTORY'
      );
    }

    const [prewinnerRows] = await connection.execute(
      `SELECT w.participant_id, p.unit, p.name, p.active
       FROM prewinners w
       JOIN participants p ON p.id = w.participant_id
       ORDER BY p.unit`
    );
    const activeIds = new Set(activeParticipants.map((participant) => participant.id));
    if (
      prewinnerRows.length !== REQUIRED_PREWINNER_COUNT ||
      prewinnerRows.some((row) => !row.active || !activeIds.has(row.participant_id))
    ) {
      throw new DomainError(
        'Tetapkan tepat 2 peserta aktif sebagai penerima Mobil 2023 sebelum memulai.',
        409,
        'INVALID_PREWINNER_COUNT'
      );
    }

    const missingNameCount = activeParticipants.filter(
      (participant) => !participant.name.trim()
    ).length;
    if (missingNameCount > 0) {
      throw new DomainError(
        `Lengkapi Nama untuk ${missingNameCount} peserta aktif sebelum memulai.`,
        409,
        'MISSING_PARTICIPANT_NAME'
      );
    }

    const prewinnerIds = new Set(prewinnerRows.map((row) => row.participant_id));
    const now = nowWib();
    let turnNo = 0;
    for (const participant of activeParticipants) {
      turnNo += 1;
      const availablePrizes = prewinnerIds.has(participant.id) ? prizes2023 : prizes2026;
      const prize = availablePrizes.shift();
      if (!prize) {
        throw new DomainError(
          'Stok hadiah tidak sesuai dengan jumlah peserta dan prewinner.',
          409,
          'INVALID_PRIZE_INVENTORY'
        );
      }
      await connection.execute(
        'INSERT INTO assignments (participant_id, prize_id, turn_no, created_at) VALUES (?, ?, ?, ?)',
        [participant.id, prize.id, turnNo, now]
      );
    }
    if (prizes2023.length !== 0 || prizes2026.length !== 0) {
      throw new DomainError(
        'Stok hadiah tidak sesuai dengan jumlah peserta dan prewinner.',
        409,
        'INVALID_PRIZE_INVENTORY'
      );
    }

    const nextRunNo = Number(event.run_no) + 1;
    await connection.execute(
      `UPDATE events
       SET status = 'running', run_no = ?, started_at = ?, finished_at = NULL, updated_at = ?
       WHERE id = 1`,
      [nextRunNo, now, now]
    );
    await audit(
      connection,
      actor,
      'event_start',
      `Memulai acara: ${REQUIRED_ACTIVE_COUNT} peserta aktif; Mobil 2023 untuk ` +
        `${prewinnerRows.map(participantLabel).join(' dan ')}.`,
      ip
    );
    return { runId: nextRunNo };
  });
}

export async function getPublicState() {
  const rows = await query(
    `SELECT e.status, e.run_no, e.display_variant,
            (SELECT COUNT(*) FROM prizes) AS total,
            (SELECT COUNT(*) FROM draws) AS drawn
     FROM events e
     WHERE e.id = 1`
  );
  if (rows.length === 0) {
    throw new Error('Event belum diinisialisasi. Jalankan npm run db:setup.');
  }
  const row = rows[0];
  const activeVariant =
    findVariant(row.display_variant) || findVariant(DEFAULT_VARIANT_KEY);
  let nextUnit = null;
  if (row.status === 'running') {
    const nextRows = await query(
      `SELECT p.unit
       FROM assignments a
       JOIN participants p ON p.id = a.participant_id
       WHERE NOT EXISTS (SELECT 1 FROM draws d WHERE d.assignment_id = a.id)
       ORDER BY a.turn_no
       LIMIT 1`
    );
    nextUnit = nextRows[0] ? nextRows[0].unit : null;
  }
  return {
    status: row.status,
    drawn: Number(row.drawn),
    total: Number(row.total),
    runId: Number(row.run_no),
    variant: activeVariant.key,
    nextUnit
  };
}

function staleStateError() {
  return new DomainError(
    'Status undian sudah berubah. Muat ulang halaman lalu coba lagi.',
    409,
    'STALE_STATE'
  );
}

export async function spin({ runId, expectedDrawn, actor = 'front', ip = null } = {}) {
  const requestRunId = parsePositiveInt(runId);
  const requestExpectedDrawn = parseNonNegativeInt(expectedDrawn);

  return withTransaction(async (connection) => {
    const event = await lockEvent(connection);
    if (event.status !== 'running') throw staleStateError();
    if (Number(event.run_no) !== requestRunId) throw staleStateError();

    const [countRows] = await connection.execute('SELECT COUNT(*) AS n FROM draws');
    const drawnBefore = Number(countRows[0].n);
    if (drawnBefore !== requestExpectedDrawn) throw staleStateError();

    const [assignmentRows] = await connection.execute(
      `SELECT a.id, a.turn_no, a.participant_id, a.prize_id, p.name, p.unit, pr.label, pr.\`year\` AS prize_year
       FROM assignments a
       JOIN participants p ON p.id = a.participant_id
       JOIN prizes pr ON pr.id = a.prize_id
       WHERE NOT EXISTS (SELECT 1 FROM draws d WHERE d.assignment_id = a.id)
       ORDER BY a.turn_no
       LIMIT 1`
    );
    if (assignmentRows.length === 0) throw staleStateError();
    const assignment = assignmentRows[0];
    const now = nowWib();

    try {
      await connection.execute(
        `INSERT INTO draws
           (assignment_id, participant_id, prize_id, prize_year, turn_no, drawn_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          assignment.id,
          assignment.participant_id,
          assignment.prize_id,
          assignment.prize_year,
          assignment.turn_no,
          now
        ]
      );
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') throw staleStateError();
      throw error;
    }

    const [prizeCountRows] = await connection.execute('SELECT COUNT(*) AS n FROM prizes');
    const total = Number(prizeCountRows[0].n);
    const [remainingRows] = await connection.execute(
      `SELECT COUNT(*) AS n
       FROM assignments a
       WHERE NOT EXISTS (SELECT 1 FROM draws d WHERE d.assignment_id = a.id)`
    );
    const finished = Number(remainingRows[0].n) === 0;
    if (finished) {
      await connection.execute(
        "UPDATE events SET status = 'finished', finished_at = ?, updated_at = ? WHERE id = 1",
        [now, now]
      );
    }
    const [nextRows] = await connection.execute(
      `SELECT p.unit
       FROM assignments a
       JOIN participants p ON p.id = a.participant_id
       WHERE NOT EXISTS (SELECT 1 FROM draws d WHERE d.assignment_id = a.id)
       ORDER BY a.turn_no
       LIMIT 1`
    );
    const nextUnit = nextRows[0] ? nextRows[0].unit : null;

    await audit(
      connection,
      actor,
      'spin',
      `Undian ke-${assignment.turn_no}: ` +
        `${participantLabel({ unit: assignment.unit, name: assignment.name })} mendapat ${assignment.label}.`,
      ip
    );
    return {
      winner: {
        unit: assignment.unit,
        year: Number(assignment.prize_year),
        label: assignment.label
      },
      drawn: drawnBefore + 1,
      total,
      finished,
      nextUnit
    };
  });
}

export async function undoLastDraw(actor, ip) {
  return withTransaction(async (connection) => {
    const event = await lockEvent(connection);
    if (event.status !== 'running' && event.status !== 'finished') {
      throw new DomainError('Belum ada undian yang bisa dibatalkan.', 409, 'NO_DRAWS');
    }
    const [rows] = await connection.execute(
      `SELECT d.id, d.turn_no, d.prize_year, p.unit, p.name, pr.label
       FROM draws d
       JOIN participants p ON p.id = d.participant_id
       JOIN prizes pr ON pr.id = d.prize_id
       ORDER BY d.turn_no DESC
       LIMIT 1`
    );
    if (rows.length === 0) {
      throw new DomainError('Belum ada undian yang bisa dibatalkan.', 409, 'NO_DRAWS');
    }
    const last = rows[0];
    await connection.execute('DELETE FROM draws WHERE id = ?', [last.id]);
    const now = nowWib();
    await connection.execute(
      "UPDATE events SET status = 'running', finished_at = NULL, updated_at = ? WHERE id = 1",
      [now]
    );
    await audit(
      connection,
      actor,
      'event_undo',
      `Membatalkan undian ke-${last.turn_no}: ` +
        `${participantLabel({ unit: last.unit, name: last.name })} (${last.label}).`,
      ip
    );
    return {
      removed: {
        name: last.name,
        unit: last.unit,
        year: Number(last.prize_year),
        label: last.label,
        turnNo: Number(last.turn_no)
      }
    };
  });
}

export async function resetEvent(actor, ip) {
  return withTransaction(async (connection) => {
    const event = await lockEvent(connection);
    if (event.status === 'draft') {
      throw new DomainError(
        'Acara belum dimulai; tidak ada hasil yang perlu direset.',
        409,
        'EVENT_NOT_STARTED'
      );
    }
    const [drawRows] = await connection.execute('SELECT COUNT(*) AS n FROM draws');
    const removedDraws = Number(drawRows[0].n);
    await connection.execute('DELETE FROM draws');
    await connection.execute('DELETE FROM assignments');
    const now = nowWib();
    await connection.execute(
      "UPDATE events SET status = 'draft', started_at = NULL, finished_at = NULL, updated_at = ? WHERE id = 1",
      [now]
    );
    await audit(
      connection,
      actor,
      'event_reset',
      `Mereset acara: ${removedDraws} undian dan assignment dihapus. Peserta dan pilihan Mobil 2023 dipertahankan.`,
      ip
    );
    return { removedDraws };
  });
}

export async function getSummary() {
  const eventRows = await query('SELECT status FROM events WHERE id = 1');
  if (eventRows.length === 0) {
    throw new Error('Event belum diinisialisasi. Jalankan npm run db:setup.');
  }
  if (eventRows[0].status !== 'finished') return null;
  const rows = await query(
    `SELECT d.turn_no, p.name, p.unit, pr.label, pr.\`year\` AS prize_year
     FROM draws d
     JOIN participants p ON p.id = d.participant_id
     JOIN prizes pr ON pr.id = d.prize_id
     ORDER BY d.turn_no`
  );
  return {
    winners: rows.map((row) => ({
      turnNo: Number(row.turn_no),
      unit: row.unit,
      year: Number(row.prize_year),
      label: row.label
    }))
  };
}

export async function listResults() {
  const rows = await query(
    `SELECT d.turn_no, p.name, p.unit, pr.label, pr.\`year\` AS prize_year, d.drawn_at
     FROM draws d
     JOIN participants p ON p.id = d.participant_id
     JOIN prizes pr ON pr.id = d.prize_id
     ORDER BY d.turn_no`
  );
  return rows.map((row) => ({
    turnNo: Number(row.turn_no),
    name: row.name,
    unit: row.unit,
    year: Number(row.prize_year),
    label: row.label,
    drawnAt: row.drawn_at
  }));
}

async function readAdminEvent() {
  const rows = await query(
    'SELECT status, run_no, started_at, finished_at, display_variant FROM events WHERE id = 1'
  );
  if (rows.length === 0) {
    throw new Error('Event belum diinisialisasi. Jalankan npm run db:setup.');
  }
  return rows[0];
}

async function readPrizesSummary() {
  const rows = await query(
    `SELECT p.\`year\`, p.label, COUNT(*) AS total, COUNT(d.id) AS drawn
     FROM prizes p
     LEFT JOIN draws d ON d.prize_id = p.id
     GROUP BY p.\`year\`, p.label
     ORDER BY p.\`year\` DESC, p.label`
  );
  return rows.map((row) => {
    const total = Number(row.total);
    const drawn = Number(row.drawn);
    return {
      year: Number(row.year),
      label: row.label,
      total,
      drawn,
      remaining: total - drawn
    };
  });
}

async function readMonitorRows() {
  const rows = await query(
    `SELECT a.turn_no, p.name, p.unit, pr.\`year\` AS prize_year, pr.label, d.drawn_at
     FROM assignments a
     JOIN participants p ON p.id = a.participant_id
     JOIN prizes pr ON pr.id = a.prize_id
     LEFT JOIN draws d ON d.assignment_id = a.id
     ORDER BY a.turn_no`
  );
  return rows.map((row) => {
    const drawn = row.drawn_at !== null && row.drawn_at !== undefined;
    return {
      turnNo: Number(row.turn_no),
      name: row.name,
      unit: row.unit,
      prewinner: Number(row.prize_year) === 2023,
      drawn,
      label: drawn ? row.label : null,
      year: drawn ? Number(row.prize_year) : null,
      drawnAt: drawn ? row.drawn_at : null
    };
  });
}

async function readParticipants() {
  const rows = await query('SELECT id, unit, name, active FROM participants ORDER BY unit');
  return rows.map((row) => ({
    id: row.id,
    unit: row.unit,
    name: row.name,
    active: Boolean(Number(row.active))
  }));
}

async function readPrewinners() {
  const rows = await query(
    `SELECT p.id, p.unit, p.name, p.active
     FROM prewinners w
     JOIN participants p ON p.id = w.participant_id
     ORDER BY p.unit`
  );
  return rows.map((row) => ({
    id: row.id,
    unit: row.unit,
    name: row.name,
    active: Boolean(Number(row.active))
  }));
}

async function readAuditLogs() {
  const rows = await query(
    `SELECT id, actor, action, detail, ip, created_at
     FROM audit_logs
     ORDER BY id DESC
     LIMIT 100`
  );
  return rows.map((row) => ({
    id: Number(row.id),
    actor: row.actor,
    action: row.action,
    detail: row.detail,
    ip: row.ip,
    createdAt: row.created_at
  }));
}

export async function getAdminPageData() {
  const [event, prizesByYear, participants, prewinners, logs] = await Promise.all([
    readAdminEvent(),
    readPrizesSummary(),
    readParticipants(),
    readPrewinners(),
    readAuditLogs()
  ]);

  const activeCount = participants.filter((participant) => participant.active).length;
  const missingNameCount = participants.filter(
    (participant) => participant.active && !participant.name.trim()
  ).length;
  const monitor = event.status === 'draft' ? [] : await readMonitorRows();
  let order;
  if (event.status === 'draft') {
    const prewinnerIds = new Set(prewinners.map((prewinner) => prewinner.id));
    const activeParticipants = await query(
      'SELECT id, unit, name FROM participants WHERE active = 1 ORDER BY unit, name'
    );
    order = activeParticipants.map((participant, index) => ({
      turnNo: index + 1,
      name: participant.name,
      unit: participant.unit,
      prewinner: prewinnerIds.has(participant.id)
    }));
  } else {
    order = monitor.map((row) => ({
      turnNo: row.turnNo,
      name: row.name,
      unit: row.unit,
      prewinner: row.prewinner
    }));
  }

  const total = prizesByYear.reduce((sum, prize) => sum + prize.total, 0);
  const drawn = prizesByYear.reduce((sum, prize) => sum + prize.drawn, 0);
  const prewinnerReady = prewinners.length === 2 && prewinners.every((prewinner) => prewinner.active);
  const stockReady =
    total === REQUIRED_PRIZE_COUNT &&
    (prizesByYear.find((prize) => prize.year === 2023)?.total ?? 0) === REQUIRED_2023_PRIZES &&
    (prizesByYear.find((prize) => prize.year === 2026)?.total ?? 0) === REQUIRED_2026_PRIZES;
  const activeVariant =
    findVariant(event.display_variant) || findVariant(DEFAULT_VARIANT_KEY);

  return {
    event: {
      status: event.status,
      runNo: Number(event.run_no),
      startedAt: event.started_at,
      finishedAt: event.finished_at,
      displayVariant: activeVariant.key
    },
    displayVariant: activeVariant.key,
    activeVariant,
    variantOptions: VARIANTS.map(({ id, key, name, description }) => ({
      id,
      key,
      name,
      description
    })),
    activeCount,
    requiredActive: REQUIRED_ACTIVE_COUNT,
    canStart:
      event.status === 'draft' &&
      activeCount === REQUIRED_ACTIVE_COUNT &&
      prewinnerReady &&
      missingNameCount === 0 &&
      stockReady,
    prewinners,
    prewinnerReady,
    missingNameCount,
    prizeStockReady: stockReady,
    participants,
    order,
    monitor,
    prizesByYear,
    drawn,
    total,
    remainingTotal: total - drawn,
    logs
  };
}

export async function getMonitorData() {
  const event = await readAdminEvent();
  const prizesByYear = await readPrizesSummary();
  const monitor = event.status === 'draft' ? [] : await readMonitorRows();
  const total = prizesByYear.reduce((sum, prize) => sum + prize.total, 0);
  const drawn = prizesByYear.reduce((sum, prize) => sum + prize.drawn, 0);
  return {
    status: event.status,
    runNo: Number(event.run_no),
    drawn,
    total,
    remainingTotal: total - drawn,
    prizesByYear,
    monitor
  };
}
