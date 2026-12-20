process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const db = require('../src/db/pool');
const migrate = require('../src/db/migrate');

const run = Date.now();
const email = (n) => `${n}.${run}@test.dev`;
const PASSWORD = 'Passw0rd!x';
const link = 'https://onedrive.live.com/submit/abc';
const future = new Date(Date.now() + 86400000).toISOString();

const api = request(app);
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const ctx = {};

before(async () => {
  await migrate();
  await db.query(`INSERT INTO users (name,email,password_hash,role) VALUES ('Prof',$1,$2,'admin')`, [
    email('prof'),
    await bcrypt.hash(PASSWORD, 4),
  ]);
});

after(async () => {
  // Clean up only what this run created.
  await db.query(`DELETE FROM assignments WHERE title LIKE $1`, [`T${run}%`]);
  await db.query(`DELETE FROM groups WHERE name LIKE $1`, [`G${run}%`]);
  await db.query(`DELETE FROM users WHERE email LIKE $1`, [`%.${run}@test.dev`]);
  await db.pool.end();
});

test('auth: register is always student, login works, duplicates and bad input rejected', async () => {
  const r = await api.post('/api/auth/register').send({ name: 'Alice', email: email('alice'), password: PASSWORD, role: 'admin' });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.role, 'student'); // cannot self-promote
  ctx.alice = r.body.token;
  ctx.aliceId = r.body.user.id;

  const b = await api.post('/api/auth/register').send({ name: 'Bob', email: email('bob'), password: PASSWORD });
  ctx.bob = b.body.token;
  ctx.bobId = b.body.user.id;
  const c = await api.post('/api/auth/register').send({ name: 'Cara', email: email('cara'), password: PASSWORD });
  ctx.cara = c.body.token;

  assert.equal((await api.post('/api/auth/register').send({ name: 'Alice', email: email('alice'), password: PASSWORD })).status, 409);
  assert.equal((await api.post('/api/auth/register').send({ name: 'X', email: 'bad', password: '1' })).status, 400);
  assert.equal((await api.post('/api/auth/login').send({ email: email('alice'), password: 'wrong' })).status, 401);

  const l = await api.post('/api/auth/login').send({ email: email('prof'), password: PASSWORD });
  assert.equal(l.status, 200);
  assert.equal(l.body.user.role, 'admin');
  ctx.prof = l.body.token;

  assert.equal((await api.get('/api/auth/me').set(auth(ctx.alice))).body.user.email, email('alice'));
});

test('authz: unauthenticated and wrong-role requests are blocked', async () => {
  assert.equal((await api.get('/api/assignments')).status, 401);
  assert.equal((await api.get('/api/assignments').set({ Authorization: 'Bearer junk' })).status, 401);
  assert.equal((await api.get('/api/admin/analytics').set(auth(ctx.alice))).status, 403);
  assert.equal((await api.post('/api/assignments').set(auth(ctx.alice)).send({})).status, 403);
  assert.equal((await api.get('/api/groups').set(auth(ctx.prof))).status, 403);
});

test('groups: create, add by email and by id, duplicates, non-member access', async () => {
  const g = await api.post('/api/groups').set(auth(ctx.alice)).send({ name: `G${run}-a` });
  assert.equal(g.status, 201);
  ctx.group = g.body.group.id;
  assert.equal(g.body.group.members.length, 1);

  const byEmail = await api.post(`/api/groups/${ctx.group}/members`).set(auth(ctx.alice)).send({ email: email('bob') });
  assert.equal(byEmail.status, 201);
  assert.equal(byEmail.body.group.members.length, 2);
  assert.equal((await api.post(`/api/groups/${ctx.group}/members`).set(auth(ctx.alice)).send({ email: email('bob') })).status, 409);
  assert.equal((await api.post(`/api/groups/${ctx.group}/members`).set(auth(ctx.alice)).send({ email: 'nobody@test.dev' })).status, 404);
  assert.equal((await api.post(`/api/groups/${ctx.group}/members`).set(auth(ctx.alice)).send({ email: email('prof') })).status, 400);
  assert.equal((await api.post(`/api/groups/${ctx.group}/members`).set(auth(ctx.cara)).send({ email: email('cara') })).status, 403);
  assert.equal((await api.get(`/api/groups/${ctx.group}`).set(auth(ctx.cara))).status, 403);

  const g2 = await api.post('/api/groups').set(auth(ctx.cara)).send({ name: `G${run}-b` });
  ctx.group2 = g2.body.group.id;
  assert.equal((await api.post(`/api/groups/${ctx.group2}/members`).set(auth(ctx.cara)).send({ studentId: ctx.bobId })).status, 201);
});

test('assignments: admin CRUD and validation', async () => {
  const bad = await api.post('/api/assignments').set(auth(ctx.prof)).send({ title: `T${run}`, dueDate: future, onedriveLink: 'http://x.com' });
  assert.equal(bad.status, 400);

  const all = await api.post('/api/assignments').set(auth(ctx.prof)).send({
    title: `T${run}-all`, description: 'for everyone', dueDate: future, onedriveLink: link, assignToAll: true,
  });
  assert.equal(all.status, 201);
  ctx.aAll = all.body.assignment.id;

  const some = await api.post('/api/assignments').set(auth(ctx.prof)).send({
    title: `T${run}-some`, dueDate: future, onedriveLink: link, assignToAll: false, groupIds: [ctx.group],
  });
  assert.equal(some.status, 201);
  ctx.aSome = some.body.assignment.id;
  assert.equal(some.body.assignment.groups.length, 1);

  const none = await api.post('/api/assignments').set(auth(ctx.prof)).send({
    title: `T${run}-none`, dueDate: future, onedriveLink: link, assignToAll: false, groupIds: [],
  });
  assert.equal(none.status, 400);

  const up = await api.put(`/api/assignments/${ctx.aAll}`).set(auth(ctx.prof)).send({
    title: `T${run}-all-v2`, dueDate: future, onedriveLink: link, assignToAll: true,
  });
  assert.equal(up.body.assignment.title, `T${run}-all-v2`);
});

test('submission: strict two-step confirmation, scoped to group membership and targeting', async () => {
  const list = await api.get('/api/assignments').set(auth(ctx.alice));
  const mine = list.body.assignments.filter((a) => a.title.startsWith(`T${run}`));
  assert.equal(mine.length, 2);
  assert.ok(mine[0].onedriveLink);

  // Cannot skip step 1.
  assert.equal((await api.post(`/api/assignments/${ctx.aAll}/submission/confirm`).set(auth(ctx.alice)).send({ groupId: ctx.group })).status, 409);
  // Non-member cannot act for the group.
  assert.equal((await api.post(`/api/assignments/${ctx.aAll}/submission/request`).set(auth(ctx.cara)).send({ groupId: ctx.group })).status, 403);
  // Assignment targeted at another group cannot be submitted by group2.
  assert.equal((await api.post(`/api/assignments/${ctx.aSome}/submission/request`).set(auth(ctx.cara)).send({ groupId: ctx.group2 })).status, 400);

  // Step 1 then step 2 (by a different member).
  assert.equal((await api.post(`/api/assignments/${ctx.aAll}/submission/request`).set(auth(ctx.alice)).send({ groupId: ctx.group })).body.status, 'pending');
  assert.equal((await api.post(`/api/assignments/${ctx.aAll}/submission/request`).set(auth(ctx.alice)).send({ groupId: ctx.group })).status, 409);
  const done = await api.post(`/api/assignments/${ctx.aAll}/submission/confirm`).set(auth(ctx.bob)).send({ groupId: ctx.group });
  assert.equal(done.body.status, 'confirmed');
  assert.equal((await api.delete(`/api/assignments/${ctx.aAll}/submission`).set(auth(ctx.alice)).send({ groupId: ctx.group })).status, 409); // confirmed is final

  // Pending can be cancelled.
  await api.post(`/api/assignments/${ctx.aSome}/submission/request`).set(auth(ctx.alice)).send({ groupId: ctx.group });
  assert.equal((await api.delete(`/api/assignments/${ctx.aSome}/submission`).set(auth(ctx.alice)).send({ groupId: ctx.group })).status, 204);
});

test('progress: group progress reflects confirmed submissions', async () => {
  const g = await api.get(`/api/groups/${ctx.group}`).set(auth(ctx.alice));
  // Other tests' data may exist in the shared dev DB, so assert relative facts.
  assert.ok(g.body.group.progress.confirmed >= 1);
  assert.ok(g.body.group.progress.total >= 2);
  assert.ok(g.body.group.progress.percent > 0);
});

test('admin: tracking (group + student wise) and analytics', async () => {
  const t = await api.get(`/api/admin/assignments/${ctx.aAll}/tracking`).set(auth(ctx.prof));
  assert.equal(t.status, 200);
  const grp = t.body.groups.find((x) => x.groupId === ctx.group);
  assert.equal(grp.status, 'confirmed');
  assert.ok(t.body.students.some((s) => s.studentId === ctx.aliceId && s.status === 'confirmed'));
  assert.equal(t.body.groups.find((x) => x.groupId === ctx.group2).status, 'not_submitted');

  assert.equal((await api.get('/api/admin/students').set(auth(ctx.prof))).status, 200);
  assert.equal((await api.get('/api/admin/groups').set(auth(ctx.prof))).status, 200);
  const a = await api.get('/api/admin/analytics').set(auth(ctx.prof));
  assert.equal(a.status, 200);
  assert.ok(a.body.totals.confirmedSubmissions >= 1);
  assert.ok(Array.isArray(a.body.assignments) && Array.isArray(a.body.groups));

  assert.equal((await api.get('/api/assignments/not-a-uuid').set(auth(ctx.prof))).status, 400);
  assert.equal((await api.delete(`/api/assignments/${ctx.aSome}`).set(auth(ctx.prof))).status, 204);
});
