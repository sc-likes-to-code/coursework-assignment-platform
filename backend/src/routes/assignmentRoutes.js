const router = require('express').Router();
const assignment = require('../controllers/assignmentController');
const submission = require('../controllers/submissionController');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');
const { idParam } = require('../utils/schemas');

const student = requireRole('student');
const professor = requireRole('professor');
const withId = validate(idParam, 'params');

router.get('/:id', withId, assignment.getOne);
router.put('/:id', professor, withId, validate(assignment.assignmentBody), assignment.update);
router.delete('/:id', professor, withId, assignment.remove);
router.get('/:id/submissions', professor, withId, validate(assignment.statusQuery, 'query'), assignment.submissions);

router.put('/:id/submission', student, withId, validate(submission.submitBody), submission.submit);
router.post('/:id/submission/acknowledge', student, withId, submission.acknowledge);

module.exports = router;
