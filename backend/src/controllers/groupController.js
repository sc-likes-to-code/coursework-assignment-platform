const { z } = require('zod');
const db = require('../db/pool');
const { email, uuid } = require('../utils/schemas');
const { HttpError, asyncHandler } = require('../utils/httpError');
const { getCourse } = require('../services/access');
const { groupById, groupsForStudent } = require('../services/groups');

const createBody = z.object({ name: z.string().trim().min(2, 'Enter a group name').max(100) });
const memberBody = z.object({ email });
const leaderBody = z.object({ studentId: uuid });
const memberParams = z.object({ id: uuid, studentId: uuid });

const listMine = asyncHandler(async (req, res) => res.json({ groups: await groupsForStudent(req.user.id) }));

// Whoever creates the group leads it.
const create = asyncHandler(async (req, res) => {
  const course = await getCourse(req.params.id, req.user);
  try {
    const id = await db.withTransaction(async (client) => {
      const { rows } = await client.query('INSERT INTO groups (course_id, name, leader_id) VALUES ($1,$2,$3) RETURNING id', [
        course.id, req.body.name, req.user.id,
      ]);
      await client.query('INSERT INTO group_members (group_id, course_id, student_id) VALUES ($1,$2,$3)', [rows[0].id, course.id, req.user.id]);
      return rows[0].id;
    });
    res.status(201).json({ group: await groupById(id) });
  } catch (err) {
    if (err.code !== '23505') throw err;
    throw new HttpError(409, err.constraint === 'groups_course_name_uq'
      ? 'This course already has a group with that name'
      : 'You are already in a group for this course');
  }
});

// Locks the group, checks the caller belongs to it, then runs the change.
const changeGroup = (groupId, userId, { leaderOnly = false, membership = true }, fn) =>
  db.withTransaction(async (client) => {
    await client.query('SELECT 1 FROM groups WHERE id = $1 FOR UPDATE', [groupId]);
    const group = await groupById(groupId, client);
    if (!group || !group.members.some((m) => m.id === userId)) throw new HttpError(404, 'Group not found');
    if (leaderOnly && group.leaderId !== userId) throw new HttpError(403, 'Only the group leader can do this');
    if (membership && group.locked) throw new HttpError(409, 'Members are locked because this group has already submitted work');
    await fn(client, group);
  });

const addMember = asyncHandler(async (req, res) => {
  try {
    await changeGroup(req.params.id, req.user.id, { leaderOnly: true }, async (client, group) => {
      const { rows } = await client.query(
        `SELECT u.id FROM users u JOIN enrollments e ON e.student_id = u.id AND e.course_id = $2 WHERE lower(u.email) = $1`,
        [req.body.email, group.courseId],
      );
      if (!rows[0]) throw new HttpError(404, `No student in ${group.courseCode} has that email. They need to join the course first.`);
      await client.query('INSERT INTO group_members (group_id, course_id, student_id) VALUES ($1,$2,$3)', [group.id, group.courseId, rows[0].id]);
    });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'That student is already in a group for this course');
    throw err;
  }
  res.status(201).json({ group: await groupById(req.params.id) });
});

// The leader removes others; anyone else can leave. A leader leaves by handing over first, or by being the last one out.
const removeMember = asyncHandler(async (req, res) => {
  const { id, studentId } = req.params;
  await changeGroup(id, req.user.id, {}, async (client, group) => {
    if (studentId !== req.user.id && group.leaderId !== req.user.id) throw new HttpError(403, 'Only the group leader can remove members');
    if (!group.members.some((m) => m.id === studentId)) throw new HttpError(404, 'That student is not in this group');
    if (studentId === group.leaderId) {
      if (group.members.length > 1) throw new HttpError(409, 'Make someone else the leader before you leave');
      await client.query('DELETE FROM groups WHERE id = $1', [id]);
      return;
    }
    await client.query('DELETE FROM group_members WHERE group_id = $1 AND student_id = $2', [id, studentId]);
  });
  res.status(204).end();
});

// Allowed even after members lock, so a group is never stuck without someone who can acknowledge.
const changeLeader = asyncHandler(async (req, res) => {
  const { studentId } = req.body;
  await changeGroup(req.params.id, req.user.id, { leaderOnly: true, membership: false }, async (client, group) => {
    if (!group.members.some((m) => m.id === studentId)) throw new HttpError(404, 'That student is not in this group');
    await client.query('UPDATE groups SET leader_id = $2 WHERE id = $1', [group.id, studentId]);
  });
  res.json({ group: await groupById(req.params.id) });
});

module.exports = { createBody, memberBody, leaderBody, memberParams, listMine, create, addMember, removeMember, changeLeader };
