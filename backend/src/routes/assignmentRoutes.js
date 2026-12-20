const router = require('express').Router();
const c = require('../controllers/assignmentController');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');

const student = requireRole('student');
const admin = requireRole('admin');
const withId = validate(c.idParam, 'params');

// Both roles
router.get('/', c.list);
router.get('/:id', withId, c.getOne);

// Admin (professor): manage assignments
router.post('/', admin, validate(c.assignmentBody), c.create);
router.put('/:id', admin, withId, validate(c.assignmentBody), c.update);
router.delete('/:id', admin, withId, c.remove);

// Student: two-step submission confirmation on behalf of a group
router.post('/:id/submission/request', student, withId, validate(c.submissionBody), c.requestSubmission);
router.post('/:id/submission/confirm', student, withId, validate(c.submissionBody), c.confirmSubmission);
router.delete('/:id/submission', student, withId, validate(c.submissionBody), c.cancelSubmission);

module.exports = router;
