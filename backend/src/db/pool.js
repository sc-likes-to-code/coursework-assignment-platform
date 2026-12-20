const { Pool } = require('pg');
const env = require('../config/env');

const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.dbSsl ? { rejectUnauthorized: false } : undefined,
  max: env.nodeEnv === 'production' ? 5 : 10, // small pool: serverless-friendly
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
