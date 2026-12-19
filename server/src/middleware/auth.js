const jwt = require('jsonwebtoken');
const { queryOne } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'svr-hardware-dev-secret-key';

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      userCode: user.user_code,
      role: user.role,
      name: user.name,
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    userCode: row.user_code,
    name: row.name,
    role: row.role,
    customerType: row.customer_type,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    mustChangePassword: Boolean(row.must_change_password),
    isActive: Boolean(row.is_active),
    preferredLang: row.preferred_lang || 'en',
    createdAt: row.created_at,
  };
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await queryOne('SELECT * FROM users WHERE id = ? AND is_active = 1', [decoded.id]);
    if (!user) {
      return res.status(401).json({ error: 'Account inactive or not found' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

async function optionalAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await queryOne('SELECT * FROM users WHERE id = ? AND is_active = 1', [decoded.id]);
      if (user) req.user = user;
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied for your role' });
    }
    next();
  };
}

module.exports = {
  signToken,
  sanitizeUser,
  asyncHandler,
  authenticate,
  optionalAuth,
  requireRole,
};
