const router = require('express').Router();
const course = require('../controllers/courseController');
const assignment = require('../controllers/assignmentController');
const group = require('../controllers/groupController');
const validate = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');
const { idParam } = require('../utils/schemas');

const student = requireRole('student');
const professor = requireRole('professor');
const withId = validate(idParam, 'params');

router.get('/', course.list);
router.post('/', professor, validate(course.courseBody), course.create);
router.post('/join', student, validate(course.joinBody), course.join);
router.get('/:id', withId, course.getOne);
router.get('/:id/people', professor, withId, course.people);
router.post('/:id/assignments', professor, withId, validate(assignment.assignmentBody), assignment.create);
router.post('/:id/groups', student, withId, validate(group.createBody), group.create);

module.exports = router;
