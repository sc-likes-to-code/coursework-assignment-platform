const { z } = require('zod');
const db = require('../db/pool');
const { HttpError, asyncHandler } = require('../utils/httpError');
const { APPLIES, percent } = require('../services/progressService');

const idParam = z.object({ id: z.string().uuid() });

// Group-wise and student-wise confirmation status for one assignment.
const assignmentTracking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const a = await db.query('SELECT id, title, due_date AS "dueDate" FROM assignments WHERE id = $1', [id]);
  if (!a.rows[0]) throw new HttpError(404, 'Assignment not found');

  const { rows: groups } = await db.query(
    `SELECT g.id AS "groupId", g.name AS "groupName",
            COALESCE(s.status::text, 'not_submitted') AS status,
            s.confirmed_at AS "confirmedAt",
            cu.name AS "confirmedBy",
            COALESCE((s.status = 'confirmed' AND s.confirmed_at > a.due_date), false) AS late,
            COALESCE((SELECT json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email) ORDER BY u.name)
                        FROM group_members gm JOIN users u ON u.id = gm.user_id WHERE gm.group_id = g.id), '[]') AS members
       FROM assignments a
       JOIN groups g ON ${APPLIES}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = g.id
       LEFT JOIN users cu ON cu.id = s.confirmed_by
      WHERE a.id = $1 ORDER BY g.name`,
    [id],
  );

  // Student-wise view: each student inherits the status of the group they belong to.
  const students = groups.flatMap((g) =>
    g.members.map((m) => ({
      studentId: m.id, name: m.name, email: m.email,
      groupId: g.groupId, groupName: g.groupName, status: g.status, confirmedAt: g.confirmedAt,
    })),
  );
  const confirmed = groups.filter((g) => g.status === 'confirmed').length;
  res.json({
    assignment: a.rows[0],
    summary: { totalGroups: groups.length, confirmed, percent: percent(confirmed, groups.length) },
    groups,
    students,
  });
});

// Student-wise: every student with their groups and confirmation counts across applicable assignments.
const studentTracking = asyncHandler(async (_req, res) => {
  const { rows } = await db.query(
    `SELECT u.id, u.name, u.email,
            COALESCE(json_agg(DISTINCT g.name) FILTER (WHERE g.id IS NOT NULL), '[]') AS groups,
            COUNT(a.id)::int AS total,
            COUNT(s.id) FILTER (WHERE s.status = 'confirmed')::int AS confirmed
       FROM users u
       LEFT JOIN group_members gm ON gm.user_id = u.id
       LEFT JOIN groups g ON g.id = gm.group_id
       LEFT JOIN assignments a ON g.id IS NOT NULL AND ${APPLIES}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = g.id
      WHERE u.role = 'student'
      GROUP BY u.id ORDER BY u.name`,
  );
  res.json({ students: rows.map((r) => ({ ...r, percent: percent(r.confirmed, r.total) })) });
});

// Group-wise: every group with members and progress.
const groupTracking = asyncHandler(async (_req, res) => {
  const { rows } = await db.query(
    `SELECT g.id, g.name,
            (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS "memberCount",
            COUNT(a.id)::int AS total,
            COUNT(s.id) FILTER (WHERE s.status = 'confirmed')::int AS confirmed,
            COUNT(s.id) FILTER (WHERE s.status = 'pending')::int AS pending,
            COUNT(s.id) FILTER (WHERE s.status = 'confirmed' AND s.confirmed_at <= a.due_date)::int AS "onTime"
       FROM groups g
       LEFT JOIN assignments a ON ${APPLIES}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = g.id
      GROUP BY g.id ORDER BY g.name`,
  );
  res.json({ groups: rows.map((r) => ({ ...r, percent: percent(r.confirmed, r.total) })) });
});

// Dashboard analytics: summary counts + chart-ready series.
const analytics = asyncHandler(async (_req, res) => {
  const counts = await db.query(
    `SELECT (SELECT COUNT(*)::int FROM users WHERE role='student') AS students,
            (SELECT COUNT(*)::int FROM groups) AS groups,
            (SELECT COUNT(*)::int FROM assignments) AS assignments`,
  );

  const perAssignment = await db.query(
    `SELECT a.id, a.title, a.due_date AS "dueDate",
            COUNT(g.id)::int AS total,
            COUNT(s.id) FILTER (WHERE s.status='confirmed')::int AS confirmed,
            COUNT(s.id) FILTER (WHERE s.status='pending')::int AS pending
       FROM assignments a
       LEFT JOIN groups g ON ${APPLIES}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = g.id
      GROUP BY a.id ORDER BY a.due_date`,
  );

  const perGroup = await db.query(
    `SELECT g.id, g.name,
            COUNT(a.id)::int AS total,
            COUNT(s.id) FILTER (WHERE s.status='confirmed')::int AS confirmed,
            COUNT(s.id) FILTER (WHERE s.status='confirmed' AND s.confirmed_at <= a.due_date)::int AS "onTime"
       FROM groups g
       LEFT JOIN assignments a ON ${APPLIES}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = g.id
      GROUP BY g.id ORDER BY g.name`,
  );

  const assignments = perAssignment.rows.map((r) => ({
    ...r, notSubmitted: r.total - r.confirmed - r.pending, percent: percent(r.confirmed, r.total),
  }));
  const groups = perGroup.rows.map((r) => ({ ...r, percent: percent(r.confirmed, r.total) }));

  const totalSlots = assignments.reduce((n, r) => n + r.total, 0);
  const totalConfirmed = assignments.reduce((n, r) => n + r.confirmed, 0);
  const totalPending = assignments.reduce((n, r) => n + r.pending, 0);

  res.json({
    totals: {
      ...counts.rows[0],
      confirmedSubmissions: totalConfirmed,
      pendingSubmissions: totalPending,
      outstandingSubmissions: totalSlots - totalConfirmed - totalPending,
      overallCompletionPercent: percent(totalConfirmed, totalSlots),
    },
    assignments,
    groups,
    topGroups: [...groups].filter((g) => g.total > 0).sort((a, b) => b.percent - a.percent || b.onTime - a.onTime).slice(0, 5),
  });
});

module.exports = { idParam, assignmentTracking, studentTracking, groupTracking, analytics };
