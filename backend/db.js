require('dotenv').config();
const oracledb = require('oracledb');

// One pool per Node.js process. Concurrent callers share initialization.
let poolPromise;
let closing = false;

function initPool() {
  if (closing) return Promise.reject(new Error('Database pool is shutting down'));
  if (!poolPromise) {
    poolPromise = Promise.resolve().then(() => oracledb.createPool({
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectString: process.env.DB_CONNECTION_STRING,
      poolMin: 1,
      poolMax: 4,
      poolIncrement: 1,
      poolTimeout: 120,
      queueTimeout: 8000,
      queueMax: 50
    })).catch(error => {
      poolPromise = undefined;
      throw error;
    });
  }
  return poolPromise;
}

async function getConnection() {
  const pool = await initPool();
  return pool.getConnection();
}

async function closePool() {
  closing = true;
  if (!poolPromise) return;
  const pool = await poolPromise;
  await pool.close(10);
  poolPromise = undefined;
}

module.exports = { getConnection, initPool, closePool };
