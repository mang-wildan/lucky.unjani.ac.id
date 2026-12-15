import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { config } from '../src/config.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  const schemaSql = await fs.readFile(path.join(root, 'database', 'schema.sql'), 'utf8');
  const seedSql = await fs.readFile(path.join(root, 'database', 'seed.sql'), 'utf8');

  let connection;
  try {
    connection = await mysql.createConnection({
      host: config.db.host,
      port: config.db.port,
      user: config.db.user,
      password: config.db.password,
      database: config.db.database,
      multipleStatements: true
    });
    await connection.query(schemaSql);
    await connection.query(seedSql);
    console.log(`Schema dan seed diterapkan ke database "${config.db.database}".`);
  } catch (error) {
    if (error.code === 'ER_BAD_DB_ERROR') {
      console.error(`Database "${config.db.database}" belum ada. Buat dulu, lalu jalankan ulang perintah ini.`);
    } else {
      console.error(`Gagal menyiapkan database: ${error.message}`);
    }
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
}

await main();
