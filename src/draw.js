import { withTransaction, nowWib } from './db.js';
import { DomainError, cleanName, parsePositiveInt } from './validate.js';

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

async function audit(connection, actor, action, detail, ip) {
  await connection.execute(
    'INSERT INTO audit_logs (actor, action, detail, ip, created_at) VALUES (?, ?, ?, ?, ?)',
    [String(actor || 'system').slice(0, 50), action, detail ?? null, ip ?? null, nowWib()]
  );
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
