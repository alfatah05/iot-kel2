import mysql from 'mysql2/promise';
import { config } from '../config.js';

let pool = null;
let available = false;
let lastError = null;

export function isDbAvailable() {
  return available;
}

export function getDbError() {
  return lastError;
}

export async function initDb(log) {
  try {
    pool = mysql.createPool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.name,
      user: config.db.user,
      password: config.db.password,
      connectionLimit: config.db.pool || 5,
      waitForConnections: true,
      enableKeepAlive: true,
    });
    pool.on('connection', (conn) => {
      conn.query("SET time_zone = '+00:00'");
    });
    const [rows] = await pool.query('SELECT 1 AS ok');
    available = rows?.[0]?.ok === 1;
    lastError = null;
    log?.info({ host: config.db.host, db: config.db.name }, 'mariadb connected');
  } catch (err) {
    available = false;
    lastError = err.message;
    pool = null;
    log?.warn({ err: err.message }, 'mariadb unavailable — continuing without DB');
  }
  return available;
}

export function getPool() {
  return available ? pool : null;
}

export async function query(sql, params = []) {
  if (!available || !pool) return null;
  try {
    const [rows] = await pool.execute(sql, params);
    return rows;
  } catch (err) {
    lastError = err.message;
    return null;
  }
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
    available = false;
  }
}
