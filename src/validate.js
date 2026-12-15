export class DomainError extends Error {
  constructor(message, status = 400, code = 'VALIDATION') {
    super(message);
    this.name = 'DomainError';
    this.status = status;
    this.code = code;
  }
}

const FORBIDDEN_CHARACTERS = /[\p{Cc}\p{Cf}]/u;

export function cleanName(value) {
  if (typeof value !== 'string') {
    throw new DomainError('Nama peserta harus berupa teks.', 400, 'INVALID_NAME');
  }
  if (FORBIDDEN_CHARACTERS.test(value)) {
    throw new DomainError('Nama peserta tidak boleh mengandung karakter kontrol.', 400, 'INVALID_NAME');
  }
  const name = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (!name) {
    throw new DomainError('Nama peserta wajib diisi.', 400, 'INVALID_NAME');
  }
  if (Array.from(name).length > 100) {
    throw new DomainError('Nama peserta maksimal 100 karakter.', 400, 'INVALID_NAME');
  }
  return name;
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
