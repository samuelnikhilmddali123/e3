const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getTodayIST, formatDateDisplay, TIMEZONE } = require('../utils/dateUtils');

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '12h',
    }
  );
}

/**
 * POST /api/auth/login
 * Authenticates admin or employee and returns signed JWT + safe user profile.
 */
async function login(req, res, next) {
  try {
    const rawUsername = req.body?.username;
    const rawPassword = req.body?.password;

    if (typeof rawUsername !== 'string' || typeof rawPassword !== 'string') {
      return res.status(400).json({ message: 'Username and password are required.' });
    }

    const username = rawUsername.trim().toLowerCase();
    const password = rawPassword;

    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required.' });
    }

    const user = await User.findOne({ username }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    const token = signToken(user);
    const today = getTodayIST();

    return res.status(200).json({
      message: 'Login successful.',
      token,
      user: user.toSafeJSON(),
      serverDate: {
        iso: today,
        display: formatDateDisplay(today),
        timezone: TIMEZONE,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile and current IST server date.
 */
async function getMe(req, res) {
  const today = getTodayIST();
  return res.status(200).json({
    user: req.user.toSafeJSON(),
    serverDate: {
      iso: today,
      display: formatDateDisplay(today),
      timezone: TIMEZONE,
    },
  });
}

/**
 * POST /api/auth/logout
 * Stateless JWT logout acknowledgement (client discards token).
 */
function logout(_req, res) {
  return res.status(200).json({ message: 'Logged out successfully.' });
}

module.exports = {
  login,
  getMe,
  logout,
};
