/**
 * luoyabo | 409 | 2026-12-03 | DeepSeek-V4.1-Flash
 * MySQL 连接池（凭据来自 backend/.env）
 */
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const luoPool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10,
    dateStrings: true
});

async function luoProbe() {
    const t0 = Date.now();
    const [rows] = await luoPool.query('SELECT VERSION() AS v, DATABASE() AS d');
    return { db: rows[0].d, version: rows[0].v, ms: Date.now() - t0 };
}

module.exports = { luoPool, luoProbe };
