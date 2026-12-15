import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testDbName = process.env.TEST_DB_NAME || 'unjani_undian_test';

if (!/^[A-Za-z0-9_]+$/.test(testDbName) || !testDbName.endsWith('_test')) {
  throw new Error('TEST_DB_NAME wajib berakhiran _test dan hanya berisi huruf, angka, atau garis bawah.');
}

const connectionOptions = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? ''
};

let connection = null;

async function getConnection() {
  if (connection) return connection;
  try {
    connection = await mysql.createConnection({
      ...connectionOptions,
      database: testDbName,
      multipleStatements: true
    });
  } catch (error) {
    if (error.code !== 'ER_BAD_DB_ERROR') throw error;
    const adminConnection = await mysql.createConnection({
      ...connectionOptions,
      multipleStatements: true
    });
    try {
      await adminConnection.query(
        `CREATE DATABASE \`${testDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } finally {
      await adminConnection.end();
    }
    connection = await mysql.createConnection({
      ...connectionOptions,
      database: testDbName,
      multipleStatements: true
    });
  }
  return connection;
}

const tables = ['draws', 'assignments', 'audit_logs', 'prewinners', 'events', 'prizes', 'participants', 'admins'];
const schemaSql = await fs.readFile(path.join(root, 'database', 'schema.sql'), 'utf8');
const seedSql = await fs.readFile(path.join(root, 'database', 'seed.sql'), 'utf8');

export async function resetTestDb() {
  const db = await getConnection();
  await db.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const table of tables) {
      await db.query(`DROP TABLE IF EXISTS \`${table}\``);
    }
  } finally {
    await db.query('SET FOREIGN_KEY_CHECKS = 1');
  }
  await db.query(schemaSql);
  await db.query(seedSql);
}

export async function closeTestDb() {
  if (connection) {
    await connection.end();
    connection = null;
  }
}
