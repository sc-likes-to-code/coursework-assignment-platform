const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { call, signUp, email, PASSWORD, migrate, cleanUp } = require('./support/harness')();

const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
const assignment = (over = {}) => ({ title: 'Essay', dueDate: tomorrow, submissionType: 'individual', ...over });
let prof, rival, alice, bob, course;

before(async () => {
  await migrate();
  [prof, rival, alice, bob] = await Promise.all([signUp('Prof', 'professor'), signUp('Rival', 'professor'), signUp('Alice'), signUp('Bob')]);
});
after(cleanUp);

test('auth: each role is told where to go, and bad credentials are rejected', async () => {
  const p = await call('post', '/auth/login', null, { email: email('prof').toUpperCase(), password: PASSWORD });
  assert.equal(p.status, 200);
  assert.equal(p.body.redirectTo, '/professor');
  const s = await call('post', '/auth/login', null, { email: email('alice'), password: PASSWORD });
  assert.equal(s.body.redirectTo, '/student');
  assert.equal(s.body.user.password_hash, undefined);
  assert.equal((await call('get', '/auth/me', alice.token)).body.user.role, 'student');

  const wrong = await call('post', '/auth/login', null, { email: email('alice'), password: 'nope' });
  const unknown = await call('post', '/auth/login', null, { email: email('ghost'), password: 'nope' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, unknown.body); // no account enumeration
});

test('auth: registration reports errors per field', async () => {
  const bad = await call('post', '/auth/register', null, { name: 'X', email: 'bad', password: '1', role: 'admin' });
  assert.equal(bad.status, 400);
  assert.deepEqual(bad.body.details.map((d) => d.path).sort(), ['email', 'name', 'password', 'role']);
  const dup = await call('post', '/auth/register', null, { name: 'Alice', email: email('alice'), password: PASSWORD, role: 'student' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.details[0].path, 'email');
});

test('authorisation: missing tokens, junk tokens and wrong roles are blocked', async () => {
  assert.equal((await call('get', '/courses')).status, 401);
  assert.equal((await call('get', '/courses', 'junk')).status, 401);
  assert.equal((await call('post', '/courses', alice.token, { code: 'X1', title: 'Nope' })).status, 403);
  assert.equal((await call('post', '/courses/join', prof.token, { joinCode: 'ABCDEF' })).status, 403);
  assert.equal((await call('get', '/groups', prof.token)).status, 403);
});

test('courses: a professor creates one and students join with its code', async () => {
  const made = await call('post', '/courses', prof.token, { code: 'cs101', title: 'Intro to Computing' });
  assert.equal(made.status, 201);
  course = made.body.course;
  assert.equal(course.code, 'CS101');
  assert.match(course.joinCode, /^[A-Z2-9]{6}$/);

  assert.equal((await call('get', `/courses/${course.id}`, alice.token)).status, 404); // not enrolled yet
  const joined = await call('post', '/courses/join', alice.token, { joinCode: course.joinCode.toLowerCase() });
  assert.equal(joined.status, 201);
  assert.equal(joined.body.course.joinCode, undefined); // students don't receive the code
  assert.equal((await call('post', '/courses/join', alice.token, { joinCode: course.joinCode })).status, 409);
  assert.equal((await call('post', '/courses/join', alice.token, { joinCode: '000000' })).status, 404);
  await call('post', '/courses/join', bob.token, { joinCode: course.joinCode });

  const mine = await call('get', '/courses', prof.token);
  assert.equal(mine.body.courses[0].studentCount, 2);
});

test("ownership: another professor can't see or change the course", async () => {
  const a = (await call('post', `/courses/${course.id}/assignments`, prof.token, assignment())).body.assignment;
  assert.equal((await call('get', '/courses', rival.token)).body.courses.length, 0);
  for (const [method, path, body] of [
    ['get', `/courses/${course.id}`],
    ['get', `/courses/${course.id}/people`],
    ['post', `/courses/${course.id}/assignments`, assignment()],
    ['get', `/assignments/${a.id}`],
    ['get', `/assignments/${a.id}/submissions`],
    ['put', `/assignments/${a.id}`, assignment()],
    ['delete', `/assignments/${a.id}`],
  ]) {
    assert.equal((await call(method, path, rival.token, body)).status, 404, `${method} ${path}`);
  }
  assert.equal((await call('delete', `/assignments/${a.id}`, prof.token)).status, 204);
});

test('assignments: create, view, edit and delete, with validation', async () => {
  const path = `/courses/${course.id}/assignments`;
  assert.equal((await call('post', path, prof.token, assignment({ submissionType: 'pair' }))).status, 400);
  assert.equal((await call('post', path, prof.token, assignment({ resourceLink: 'http://insecure.dev' }))).status, 400);
  assert.equal((await call('post', path, prof.token, assignment({ dueDate: 'soon' }))).status, 400);
  assert.equal((await call('post', path, alice.token, assignment())).status, 403);

  const { id } = (await call('post', path, prof.token, assignment({ resourceLink: '' }))).body.assignment;
  const edited = await call('put', `/assignments/${id}`, prof.token, assignment({ title: 'Essay v2', submissionType: 'group' }));
  assert.equal(edited.body.assignment.title, 'Essay v2');
  assert.equal((await call('get', `/assignments/${id}`, alice.token)).body.assignment.submissionType, 'group');
  assert.equal((await call('delete', `/assignments/${id}`, prof.token)).status, 204);
  assert.equal((await call('get', `/assignments/${id}`, prof.token)).status, 404);
  assert.equal((await call('get', '/assignments/not-a-uuid', prof.token)).status, 400);
});
