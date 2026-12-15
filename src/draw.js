import { query, execute, withTransaction, nowWib } from './db.js';
import { DomainError, cleanName, parsePositiveInt, parseNonNegativeInt } from './validate.js';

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
    'SELECT id, name, active FROM participants WHERE id = ?',
    [id]
  );
  return rows[0] ?? null;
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

function duplicateNameError(error, name) {
  if (error.code === 'ER_DUP_ENTRY') {
    return new DomainError(`Nama peserta "${name}" sudah terdaftar.`, 409, 'DUPLICATE_NAME');
  }
  return error;
}

export async function addParticipant(name, actor, ip) {
  const clean = cleanName(name);
  return withTransaction(async (connection) => {
    await requireDraft(connection);
    const now = nowWib();
    let result;
    try {
      [result] = await connection.execute(
        'INSERT INTO participants (name, active, created_at, updated_at) VALUES (?, 1, ?, ?)',
        [clean, now, now]
      );
    } catch (error) {
      throw duplicateNameError(error, clean);
    }
    await audit(connection, actor, 'participant_add', `Menambah peserta "${clean}".`, ip);
    return result.insertId;
  });
}

export async function renameParticipant(id, name, actor, ip) {
  const participantId = parsePositiveInt(id);
  const clean = cleanName(name);
  await withTransaction(async (connection) => {
    await requireDraft(connection);
    const participant = await findParticipant(connection, participantId);
    if (!participant) {
      throw new DomainError('Peserta tidak ditemukan.', 404, 'PARTICIPANT_NOT_FOUND');
    }
    if (participant.name === clean) return;
    try {
      await connection.execute(
        'UPDATE participants SET name = ?, updated_at = ? WHERE id = ?',
        [clean, nowWib(), participantId]
      );
    } catch (error) {
      throw duplicateNameError(error, clean);
    }
    await audit(
      connection,
      actor,
      'participant_update',
      `Mengubah nama peserta "${participant.name}" menjadi "${clean}".`,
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

    const detail = `${active ? 'Mengaktifkan' : 'Menonaktifkan'} peserta "${participant.name}".` +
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
    const detail = `Menghapus peserta "${participant.name}".` +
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
    const names = [];
    if (participantIds.length === 2) {
      const [rows] = await connection.execute(
        'SELECT id, name, active FROM participants WHERE id IN (?, ?)',
        participantIds
      );
      if (rows.length !== 2) {
        throw new DomainError('Salah satu peserta tidak ditemukan.', 404, 'PARTICIPANT_NOT_FOUND');
      }
      const inactive = rows.find((row) => !row.active);
      if (inactive) {
        throw new DomainError(
          `Peserta "${inactive.name}" tidak aktif sehingga tidak bisa dipilih.`,
          400,
          'PREWINNER_INACTIVE'
        );
      }
      names.push(...rows.map((row) => row.name).sort((a, b) => a.localeCompare(b, 'id')));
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
        `Menetapkan Mobil 2023 (rahasia): ${names.join(' dan ')}.`,
        ip
      );
    } else if (Number(existing[0].n) > 0) {
      await audit(connection, actor, 'prewinners_clear', 'Mengosongkan pilihan Mobil 2023.', ip);
    }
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
      'SELECT id, name FROM participants WHERE active = 1 ORDER BY name, id'
    );
    if (activeParticipants.length !== REQUIRED_ACTIVE_COUNT) {
      throw new DomainError(
        `Jumlah peserta aktif harus tepat ${REQUIRED_ACTIVE_COUNT}; saat ini ${activeParticipants.length}.`,
        409,
        'INVALID_ACTIVE_COUNT'
      );
    }

    const [prizeRows] = await connection.execute(
      'SELECT id, label, year, unit_no FROM prizes ORDER BY year, unit_no'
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
      `SELECT w.participant_id, p.name, p.active
       FROM prewinners w
       JOIN participants p ON p.id = w.participant_id
       ORDER BY p.name`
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
        `${prewinnerRows.map((row) => row.name).join(' dan ')}.`,
      ip
    );
    return { runId: nextRunNo };
  });
}

export async function getPublicState() {
  const rows = await query(
    `SELECT e.status, e.run_no,
            (SELECT COUNT(*) FROM prizes) AS total,
            (SELECT COUNT(*) FROM draws) AS drawn
     FROM events e
     WHERE e.id = 1`
  );
  if (rows.length === 0) {
    throw new Error('Event belum diinisialisasi. Jalankan npm run db:setup.');
  }
  const row = rows[0];
  return {
    status: row.status,
    drawn: Number(row.drawn),
    total: Number(row.total),
    runId: Number(row.run_no)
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
      `SELECT a.id, a.turn_no, a.participant_id, a.prize_id, p.name, pr.label, pr.year AS prize_year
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

    await audit(
      connection,
      actor,
      'spin',
      `Undian ke-${assignment.turn_no}: "${assignment.name}" mendapat ${assignment.label}.`,
      ip
    );
    return {
      winner: {
        name: assignment.name,
        year: Number(assignment.prize_year),
        label: assignment.label
      },
      drawn: drawnBefore + 1,
      total,
      finished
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
      `SELECT d.id, d.turn_no, d.prize_year, p.name, pr.label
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
      `Membatalkan undian ke-${last.turn_no}: "${last.name}" (${last.label}).`,
      ip
    );
    return {
      removed: {
        name: last.name,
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
    `SELECT d.turn_no, p.name, pr.label, pr.year AS prize_year
     FROM draws d
     JOIN participants p ON p.id = d.participant_id
     JOIN prizes pr ON pr.id = d.prize_id
     ORDER BY d.turn_no`
  );
  return {
    winners: rows.map((row) => ({
      turnNo: Number(row.turn_no),
      name: row.name,
      year: Number(row.prize_year),
      label: row.label
    }))
  };
}

export async function listResults() {
  const rows = await query(
    `SELECT d.turn_no, p.name, pr.label, pr.year AS prize_year, d.drawn_at
     FROM draws d
     JOIN participants p ON p.id = d.participant_id
     JOIN prizes pr ON pr.id = d.prize_id
     ORDER BY d.turn_no`
  );
  return rows.map((row) => ({
    turnNo: Number(row.turn_no),
    name: row.name,
    year: Number(row.prize_year),
    label: row.label,
    drawnAt: row.drawn_at
  }));
}
