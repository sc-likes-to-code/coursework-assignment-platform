const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../db/pool');
const { HttpError, asyncHandler } = require('../utils/httpError');

// Verifies the Bearer token and loads the user so deleted users / role changes take effect immediately.
const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Authentication required');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }

  const { rows } = await db.query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.sub]);
  if (!rows[0]) throw new HttpError(401, 'User no longer exists');
  req.user = rows[0];
  next();
});

const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new HttpError(403, 'You do not have permission to perform this action'));
  }
  next();
};

module.exports = { authenticate, requireRole };
