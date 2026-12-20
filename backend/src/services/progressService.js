const db = require('../db/pool');

// SQL fragment: does assignment `a` apply to group `g`?
const APPLIES = `(a.assign_to_all OR EXISTS (
  SELECT 1 FROM assignment_groups ag WHERE ag.assignment_id = a.id AND ag.group_id = g.id))`;

const percent = (done, total) => (total === 0 ? 0 : Math.round((done / total) * 100));

// Progress of one group: confirmed submissions vs. assignments that apply to it.
async function groupProgress(groupId) {
  const { rows } = await db.query(
    `SELECT COUNT(a.id)::int AS total,
            COUNT(s.id) FILTER (WHERE s.status = 'confirmed')::int AS confirmed
       FROM groups g
       JOIN assignments a ON ${APPLIES}
       LEFT JOIN submissions s ON s.assignment_id = a.id AND s.group_id = g.id
      WHERE g.id = $1`,
    [groupId],
  );
  const { total, confirmed } = rows[0];
  return { total, confirmed, percent: percent(confirmed, total) };
}

module.exports = { APPLIES, percent, groupProgress };
