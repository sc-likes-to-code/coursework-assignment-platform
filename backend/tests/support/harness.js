process.env.NODE_ENV = 'test';
const { randomUUID } = require('crypto');
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/db/pool');
const migrate = require('../../src/db/migrate');

// Each test file gets its own email domain, so files run in parallel and clean up only their own data.
module.exports = function harness() {
  const domain = `${randomUUID().slice(0, 8)}.test.dev`;
  const email = (name) => `${name}@${domain}`;
  const PASSWORD = 'Passw0rd!x';

  // call('get', '/courses', token, body)
  const call = (method, path, token, body) => {
    const req = request(app)[method](`/api${path}`);
    if (token) req.set('Authorization', `Bearer ${token}`);
    return body === undefined ? req : req.send(body);
  };

  const signUp = async (name, role = 'student') => {
    const res = await call('post', '/auth/register', null, { name, email: email(name.toLowerCase()), password: PASSWORD, role });
    if (res.status !== 201) throw new Error(`Sign-up failed: ${JSON.stringify(res.body)}`);
    return { id: res.body.user.id, token: res.body.token, email: res.body.user.email };
  };

  const cleanUp = async () => {
    // Courses first: they hold the groups that reference their leaders.
    await db.query('DELETE FROM courses WHERE professor_id IN (SELECT id FROM users WHERE email LIKE $1)', [`%@${domain}`]);
    await db.query('DELETE FROM users WHERE email LIKE $1', [`%@${domain}`]);
    await db.pool.end();
  };

  return { call, signUp, email, PASSWORD, migrate, cleanUp, db };
};
