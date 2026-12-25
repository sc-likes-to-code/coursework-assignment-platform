# Round 2 design

## Goal

Round 1 tracked group confirmations against one global list of assignments. Round 2 turns it into a course
platform: professors run courses, students join them, and each assignment is submitted either individually or by
a group whose leader signs it off.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **Extend Round 1 (chosen)** | Keeps the working API, design system and deployment path. Needs a new schema, because Round 1 had no courses, leaders or individual work. |
| Rewrite from scratch | Cleaner slate, but spends the available time rebuilding things that already work. |
| New UI on a mock API | Fast to demo, but throws away a real backend and proves nothing about the data model. |

## Rules

1. A professor sees and manages only the courses they own. Anything else answers `404`, so ids can't be probed.
2. A student joins a course with its join code, and belongs to **at most one group per course**.
3. Whoever creates a group leads it. The leader adds and removes members and can hand leadership over.
4. An assignment is `individual` or `group`. The type can't change once work has been submitted.
5. Submission is two steps: **submit** (a link to the work) and then **acknowledge** (final).
   - Individual: the student does both.
   - Group: any member submits, **only the leader acknowledges**.
6. A group has one submission row. Every member reads that same row, so an acknowledgment can't be out of step
   between members.
7. Work can be replaced until it is acknowledged. Late work is accepted and flagged.
8. Group membership locks after the group's first submission, so credit can't be gained or lost afterwards.

## Out of scope

File uploads (work is shared as a link), grading, and notifications.
