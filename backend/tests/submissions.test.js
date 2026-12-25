const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { call, signUp, migrate, cleanUp, db } = require('./support/harness')();

const inDays = (n) => new Date(Date.now() + n * 86_400_000).toISOString();
const work = { workLink: 'https://onedrive.live.com/work' };
let prof, lead, member, solo, outsider, course, solo1, group1, groupId;

const view = async (who, id) => (await call('get', `/assignments/${id}`, who.token)).body;

before(async () => {
  await migrate();
  [prof, lead, member, solo, outsider] = await Promise.all([
    signUp('Prof', 'professor'), signUp('Lead'), signUp('Member'), signUp('Solo'), signUp('Outsider'),
  ]);
  course = (await call('post', '/courses', prof.token, { code: 'CS200', title: 'Systems' })).body.course;
  for (const s of [lead, member, solo]) await call('post', '/courses/join', s.token, { joinCode: course.joinCode });
  const add = async (title, submissionType, days) =>
    (await call('post', `/courses/${course.id}/assignments`, prof.token, { title, submissionType, dueDate: inDays(days) })).body.assignment;
  solo1 = await add('Individual work', 'individual', -1); // already past due
  group1 = await add('Group work', 'group', 5);
});
after(cleanUp);

test('groups: one per student per course, enrolled members only, leader manages members', async () => {
  const made = await call('post', `/courses/${course.id}/groups`, lead.token, { name: 'Alpha' });
  assert.equal(made.status, 201);
  groupId = made.body.group.id;
  assert.equal(made.body.group.leaderId, lead.id);

  assert.equal((await call('post', `/courses/${course.id}/groups`, lead.token, { name: 'Beta' })).status, 409);
  assert.equal((await call('post', `/courses/${course.id}/groups`, solo.token, { name: 'alpha' })).status, 409);
  assert.equal((await call('post', `/courses/${course.id}/groups`, outsider.token, { name: 'Gamma' })).status, 404);

  const members = `/groups/${groupId}/members`;
  assert.equal((await call('post', members, lead.token, { email: member.email })).status, 201);
  assert.equal((await call('post', members, lead.token, { email: member.email })).status, 409);
  assert.equal((await call('post', members, lead.token, { email: outsider.email })).status, 404); // not in the course
  assert.equal((await call('post', members, member.token, { email: solo.email })).status, 403); // not the leader
  assert.equal((await call('post', members, solo.token, { email: solo.email })).status, 404); // not in the group
  assert.equal((await call('delete', `${members}/${lead.id}`, lead.token)).status, 409); // must hand over first
});

test('individual: submit, replace, then acknowledge, which is final', async () => {
  const path = `/assignments/${solo1.id}/submission`;
  assert.equal((await call('post', `${path}/acknowledge`, solo.token)).status, 409); // nothing submitted
  assert.equal((await call('put', path, solo.token, { workLink: 'not a link' })).status, 400);
  assert.equal((await call('put', path, outsider.token, work)).status, 404);
  assert.equal((await call('put', path, prof.token, work)).status, 403);

  assert.equal((await call('put', path, solo.token, work)).status, 200);
  assert.equal((await call('put', path, solo.token, { workLink: 'https://example.com/v2', note: 'v2' })).status, 200);
  const before = await view(solo, solo1.id);
  assert.equal(before.submission.workLink, 'https://example.com/v2');
  assert.equal(before.submission.late, true);
  assert.deepEqual(before.permissions, { canSubmit: true, canAcknowledge: true });

  assert.equal((await call('post', `${path}/acknowledge`, solo.token)).status, 200);
  assert.equal((await call('post', `${path}/acknowledge`, solo.token)).status, 409);
  assert.equal((await call('put', path, solo.token, work)).status, 409);
  assert.equal((await view(lead, solo1.id)).submission, null); // nobody else is affected
});

test('group: any member submits, only the leader acknowledges, and every member sees it', async () => {
  const path = `/assignments/${group1.id}/submission`;
  const noGroup = await call('put', path, solo.token, work);
  assert.equal(noGroup.status, 403);

  assert.equal((await call('put', path, member.token, work)).status, 200);
  assert.equal((await view(member, group1.id)).permissions.canAcknowledge, false);
  assert.equal((await view(lead, group1.id)).permissions.canAcknowledge, true);
  assert.equal((await call('post', `${path}/acknowledge`, member.token)).status, 403);
  assert.equal((await view(member, group1.id)).submission.status, 'submitted');

  assert.equal((await call('post', `${path}/acknowledge`, lead.token)).status, 200);
  for (const who of [lead, member]) {
    const { submission, permissions } = await view(who, group1.id);
    assert.equal(submission.status, 'acknowledged');
    assert.equal(submission.acknowledgedBy, 'Lead');
    assert.deepEqual(permissions, { canSubmit: false, canAcknowledge: false });
    const { body } = await call('get', `/courses/${course.id}`, who.token);
    assert.equal(body.assignments.find((a) => a.id === group1.id).status, 'acknowledged');
  }
});

test('groups: members lock after the first submission, but leadership can still move', async () => {
  assert.equal((await call('post', `/groups/${groupId}/members`, lead.token, { email: solo.email })).status, 409);
  assert.equal((await call('delete', `/groups/${groupId}/members/${member.id}`, member.token)).status, 409);
  assert.equal((await call('put', `/groups/${groupId}/leader`, member.token, { studentId: member.id })).status, 403);
  const moved = await call('put', `/groups/${groupId}/leader`, lead.token, { studentId: member.id });
  assert.equal(moved.body.group.leaderId, member.id);
});

test('monitoring: professors see each student and can filter by status', async () => {
  const path = `/assignments/${group1.id}/submissions`;
  const all = (await call('get', path, prof.token)).body;
  assert.deepEqual(all.counts, { total: 3, not_submitted: 1, submitted: 0, acknowledged: 2, late: 0 });
  assert.equal(all.submissions.length, 3);
  const done = (await call('get', `${path}?status=acknowledged`, prof.token)).body;
  assert.deepEqual(done.submissions.map((s) => s.name).sort(), ['Lead', 'Member']);
  assert.equal(done.counts.total, 3); // counts ignore the filter
  assert.equal((await call('get', `${path}?status=junk`, prof.token)).status, 400);
  assert.equal((await call('get', path, lead.token)).status, 403);

  const c = (await call('get', '/courses', prof.token)).body.courses[0];
  assert.deepEqual([c.studentCount, c.total, c.acknowledged, c.notSubmitted], [3, 6, 3, 3]);
  const people = (await call('get', `/courses/${course.id}/people`, prof.token)).body;
  assert.equal(people.students.find((s) => s.name === 'Solo').groupName, null);
  assert.equal(people.groups[0].acknowledged, 1);
});

test("assignments: the type can't change once work is in", async () => {
  const res = await call('put', `/assignments/${group1.id}`, prof.token, { title: 'Group work', submissionType: 'individual', dueDate: inDays(5) });
  assert.equal(res.status, 409);
  assert.equal(res.body.details[0].path, 'submissionType');
});

test('database: rejects a leader who is not a member, and a submission with two owners', async () => {
  await assert.rejects(db.query('UPDATE groups SET leader_id = $2 WHERE id = $1', [groupId, solo.id]), { code: '23503' });
  await assert.rejects(
    db.query('INSERT INTO submissions (assignment_id, student_id, group_id, work_link) VALUES ($1,$2,$3,$4)', [group1.id, solo.id, groupId, 'https://x.dev']),
    { code: '23514' },
  );
});
