const { Pool } = require('pg');
const env = require('../config/env');

const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.dbSsl ? { rejectUnauthorized: true } : undefined,
  max: env.nodeEnv === 'production' ? 5 : 10, // small pool: serverless-friendly
});

// Hosted Postgres closes idle connections. Without a listener that would crash the process;
// the pool drops the dead client and opens a new one on the next query.
pool.on('error', (err) => console.error('Idle database client error:', err.message));

// Runs `fn(client)` in a transaction: commits on success, rolls back on any error.
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  query: (text, params) => pool.query(text, params),
  withTransaction,
  pool,
};
