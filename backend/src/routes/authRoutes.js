const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const env = require('../config/env');
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

// Brute-force protection. Only the credential endpoints count: `/me` runs on every page load.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.nodeEnv === 'test' ? 10000 : 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

router.post('/register', limiter, validate(c.registerSchema), c.register);
router.post('/login', limiter, validate(c.loginSchema), c.login);
router.get('/me', authenticate, c.me);

module.exports = router;
