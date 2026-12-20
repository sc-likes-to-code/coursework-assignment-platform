const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/auth');

router.use('/auth', require('./authRoutes'));

// Everything below requires a valid JWT.
router.use(authenticate);
router.use('/groups', requireRole('student'), require('./groupRoutes'));
router.use('/assignments', require('./assignmentRoutes'));
router.use('/admin', requireRole('admin'), require('./adminRoutes'));

module.exports = router;
