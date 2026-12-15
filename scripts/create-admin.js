import 'dotenv/config';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../src/auth.js';
import { withTransaction, nowWib, closePool } from '../src/db.js';

function askHidden(question) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) {
      reject(new Error('stdin bukan terminal. Set ADMIN_PASSWORD untuk menjalankan tanpa prompt.'));
      return;
    }
    process.stdout.write(question);
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };
    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === '\r' || character === '\n') {
          cleanup();
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (character === '\u0003') {
          cleanup();
          process.stdout.write('\n');
          reject(new Error('Dibatalkan.'));
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('');
          continue;
        }
        if (character >= ' ') value += character;
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const username = String(process.argv[2] || process.env.ADMIN_USERNAME || 'admin').trim();
  if (!/^[A-Za-z0-9_.-]{3,50}$/.test(username)) {
    throw new Error('Username admin harus 3–50 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.');
  }

  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    password = await askHidden('Password admin: ');
    const confirmation = await askHidden('Ulangi password: ');
    if (password !== confirmation) throw new Error('Password tidak sama.');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password minimal ${MIN_PASSWORD_LENGTH} karakter.`);
  }

  const passwordHash = await hashPassword(password);
  let action;
  await withTransaction(async (connection) => {
    const now = nowWib();
    const [existing] = await connection.execute('SELECT id FROM admins WHERE username = ?', [username]);
    if (existing.length > 0) {
      await connection.execute('UPDATE admins SET password_hash = ? WHERE id = ?', [passwordHash, existing[0].id]);
      action = 'admin_password_reset';
    } else {
      await connection.execute(
        'INSERT INTO admins (username, password_hash, created_at) VALUES (?, ?, ?)',
        [username, passwordHash, now]
      );
      action = 'admin_create';
    }
    await connection.execute(
      'INSERT INTO audit_logs (actor, action, detail, ip, created_at) VALUES (?, ?, ?, ?, ?)',
      ['cli', action, `Akun admin "${username}" ${existing.length ? 'diperbarui' : 'dibuat'} lewat CLI.`, null, now]
    );
  });
  console.log(`Akun admin "${username}" siap digunakan.`);
}

try {
  await main();
} catch (error) {
  console.error(`Gagal: ${error.message}`);
  process.exitCode = 1;
} finally {
  await closePool();
}
