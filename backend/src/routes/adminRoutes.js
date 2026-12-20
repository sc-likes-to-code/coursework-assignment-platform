const router = require('express').Router();
const c = require('../controllers/adminController');
const validate = require('../middleware/validate');

router.get('/analytics', c.analytics);
router.get('/groups', c.groupTracking);
router.get('/students', c.studentTracking);
router.get('/assignments/:id/tracking', validate(c.idParam, 'params'), c.assignmentTracking);

module.exports = router;
