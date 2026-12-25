const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const env = require('../config/env');
const db = require('../db/pool');
const { email } = require('../utils/schemas');
const { HttpError, asyncHandler } = require('../utils/httpError');

const blankToNull = (v) => v || null;

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(100),
  email,
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .refine((p) => Buffer.byteLength(p) <= 72, 'Use a shorter password'), // bcrypt ignores bytes past 72
  role: z.enum(['student', 'professor'], { message: 'Choose student or professor' }),
  rollNumber: z.string().trim().max(40).optional().transform(blankToNull),
  department: z.string().trim().max(100).optional().transform(blankToNull),
});

const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password') });

// Where each role lands after signing in. The API decides; the client follows.
const HOME = { student: '/student', professor: '/professor' };

const signToken = (user) => jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
const publicUser = ({ id, name, email: mail, role }) => ({ id, name, email: mail, role });
const session = (user) => ({ user: publicUser(user), token: signToken(user), redirectTo: HOME[user.role] });

// Professors can register openly because the role alone grants nothing:
// a professor only ever sees and manages the courses they create.
const register = asyncHandler(async (req, res) => {
  const { name, password, role, rollNumber, department } = req.body;
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const user = await db.withTransaction(async (client) => {
      const { rows } = await client.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
        [name, req.body.email, passwordHash, role],
      );
      if (role === 'student') {
        await client.query('INSERT INTO students (user_id, roll_number) VALUES ($1, $2)', [rows[0].id, rollNumber]);
      } else {
        await client.query('INSERT INTO professors (user_id, department) VALUES ($1, $2)', [rows[0].id, department]);
      }
      return rows[0];
    });
    res.status(201).json(session(user));
  } catch (err) {
    if (err.code !== '23505') throw err;
    const [path, message] = err.constraint === 'students_roll_lower_uq'
      ? ['rollNumber', 'This roll number is already registered']
      : ['email', 'An account with this email already exists'];
    throw new HttpError(409, message, [{ path, message }]);
  }
});

const login = asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT * FROM users WHERE lower(email) = $1', [req.body.email]);
  // Same message for unknown email and wrong password to avoid user enumeration.
  const ok = rows[0] && (await bcrypt.compare(req.body.password, rows[0].password_hash));
  if (!ok) throw new HttpError(401, 'Incorrect email or password');
  res.json(session(rows[0]));
});

const me = (req, res) => res.json({ user: req.user, redirectTo: HOME[req.user.role] });

module.exports = { registerSchema, loginSchema, register, login, me };
