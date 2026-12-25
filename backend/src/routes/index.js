const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');

router.use('/auth', require('./authRoutes'));

// Everything below requires a valid JWT.
router.use(authenticate);
router.use('/courses', require('./courseRoutes'));
router.use('/assignments', require('./assignmentRoutes'));
router.use('/groups', requireRole('student'), require('./groupRoutes'));

module.exports = router;
