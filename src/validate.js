export class DomainError extends Error {
  constructor(message, status = 400, code = 'VALIDATION') {
    super(message);
    this.name = 'DomainError';
    this.status = status;
    this.code = code;
  }
}

const FORBIDDEN_CHARACTERS = /[\p{Cc}\p{Cf}]/u;

function cleanParticipantText(value, { label, code, required }) {
  if (typeof value !== 'string') {
    throw new DomainError(`${label} harus berupa teks.`, 400, code);
  }
  if (FORBIDDEN_CHARACTERS.test(value)) {
    throw new DomainError(`${label} tidak boleh mengandung karakter kontrol.`, 400, code);
  }
  const text = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (required && !text) {
    throw new DomainError(`${label} wajib diisi.`, 400, code);
  }
  if (Array.from(text).length > 100) {
    throw new DomainError(`${label} maksimal 100 karakter.`, 400, code);
  }
  return text;
}

export function cleanUnit(value) {
  return cleanParticipantText(value, {
    label: 'Unit kerja',
    code: 'INVALID_UNIT',
    required: true
  });
}

export function cleanName(value) {
  if (value === undefined || value === null) return '';
  return cleanParticipantText(value, {
    label: 'Nama peserta',
    code: 'INVALID_NAME',
    required: false
  });
}

export function parsePositiveInt(value) {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  if (!/^[1-9]\d*$/.test(text)) {
    throw new DomainError('ID tidak valid.', 400, 'INVALID_ID');
  }
  const id = Number(text);
  if (!Number.isSafeInteger(id) || id > 4294967295) {
    throw new DomainError('ID tidak valid.', 400, 'INVALID_ID');
  }
  return id;
}

export function parseNonNegativeInt(value) {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  if (!/^(0|[1-9]\d*)$/.test(text)) {
    throw new DomainError('Jumlah undian tidak valid.', 400, 'INVALID_REQUEST');
  }
  const count = Number(text);
  if (!Number.isSafeInteger(count) || count > 4294967295) {
    throw new DomainError('Jumlah undian tidak valid.', 400, 'INVALID_REQUEST');
  }
  return count;
}
