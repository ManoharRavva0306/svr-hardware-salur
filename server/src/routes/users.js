const express = require('express');
const bcrypt = require('bcryptjs');
const { queryAll, queryOne, runSql } = require('../db');
const { asyncHandler, authenticate, requireRole, sanitizeUser } = require('../middleware/auth');
const { generateRandomPassword, makeId } = require('../utils/security');
const { buildWhatsAppShareUrl } = require('../services/whatsappOtp');
const { broadcastSync } = require('../services/syncHub');

const router = express.Router();

const STANDARD_CUSTOMER_TYPES = [
  'Customer',
  'Carpenter',
  'Contractor',
  'Farmer',
  'Plumber',
  'Painter',
  'Electrician',
  'Wholesale',
];

async function generateNextUserCode(role) {
  const prefix = role === 'staff' ? 'SVR-S' : role === 'owner' ? 'SVR-A' : 'SVR-C';
  const rows = await queryAll('SELECT user_code FROM users WHERE user_code LIKE ?', [`${prefix}%`]);
  let maxNum = 0;
  for (const r of rows) {
    const match = r.user_code.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

// GET /api/users/customer-types (Owner only)
router.get('/customer-types', authenticate, requireRole('owner'), asyncHandler(async (_req, res) => {
  const rows = await queryAll("SELECT DISTINCT customer_type FROM users WHERE role = 'customer' AND customer_type != ''");
  const merged = new Set(STANDARD_CUSTOMER_TYPES);
  for (const r of rows) {
    if (r.customer_type) merged.add(r.customer_type);
  }
  res.json({ types: Array.from(merged) });
}));

// GET /api/users/lookup (Owner & Staff — non-financial lookup only)
router.get('/lookup', authenticate, requireRole('owner', 'staff'), asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const role = req.query.role ? String(req.query.role) : null;
  let sql = 'SELECT id, user_code, name, role, customer_type, phone FROM users WHERE is_active = 1';
  const params = [];
  if (req.user.role === 'staff') {
    sql += " AND role != 'owner'";
  }
  if (role && ['customer', 'staff', 'owner'].includes(role)) {
    if (req.user.role === 'staff' && role === 'owner') {
      return res.json({ users: [] });
    }
    sql += ' AND role = ?';
    params.push(role);
  }
  if (q) {
    sql += ' AND (LOWER(user_code) LIKE ? OR LOWER(name) LIKE ? OR phone LIKE ? OR LOWER(customer_type) LIKE ?)';
    const pat = `%${q}%`;
    params.push(pat, pat, pat, pat);
  }
  sql += ' ORDER BY user_code ASC LIMIT 40';
  const rows = await queryAll(sql, params);
  res.json({
    users: rows.map((r) => ({
      id: r.id,
      userCode: r.user_code,
      name: r.name,
      role: r.role,
      customerType: r.customer_type,
      phone: r.phone,
    })),
  });
}));

// GET /api/users (Owner only)
router.get('/', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { role, customerType, q } = req.query;
  let sql = 'SELECT * FROM users WHERE 1=1';
  const params = [];

  if (role && ['customer', 'staff', 'owner'].includes(role)) {
    sql += ' AND role = ?';
    params.push(role);
  }
  if (customerType && customerType !== 'ALL') {
    sql += ' AND LOWER(customer_type) = LOWER(?)';
    params.push(String(customerType));
  }
  if (q && String(q).trim()) {
    const pat = `%${String(q).trim().toLowerCase()}%`;
    sql += ' AND (LOWER(user_code) LIKE ? OR LOWER(name) LIKE ? OR phone LIKE ? OR LOWER(customer_type) LIKE ? OR LOWER(address) LIKE ?)';
    params.push(pat, pat, pat, pat, pat);
  }

  sql += ' ORDER BY created_at DESC';
  const [users, balanceRows] = await Promise.all([
    queryAll(sql, params),
    queryAll(`
      SELECT
        customer_id,
        COALESCE(SUM(credit_added), 0) AS credit_balance,
        COALESCE(SUM(CASE WHEN bill_type != 'payment' THEN total_amount ELSE 0 END), 0) AS total_billed,
        COALESCE(SUM(paid_amount), 0) AS total_paid,
        COUNT(*) AS bill_count,
        MAX(bill_date) AS last_bill_date
      FROM bills
      GROUP BY customer_id
    `),
  ]);

  const balanceMap = new Map();
  for (const b of balanceRows) {
    balanceMap.set(b.customer_id, b);
  }

  const enriched = users.map((u) => {
    const base = sanitizeUser(u);
    const bal = balanceMap.get(u.id);
    return {
      ...base,
      creditBalance: bal ? Number(bal.credit_balance) : 0,
      totalBilled: bal ? Number(bal.total_billed) : 0,
      totalPaid: bal ? Number(bal.total_paid) : 0,
      billCount: bal ? Number(bal.bill_count) : 0,
      lastBillDate: bal ? bal.last_bill_date : null,
    };
  });

  res.json({ users: enriched });
}));

// POST /api/users (Owner only)
router.post('/', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { name, role, customerType, phone, address, notes, userCode, password, originUrl } = req.body || {};

  if (!name || !phone || !role) {
    return res.status(400).json({ error: 'Name, role, and mobile number are required' });
  }
  if (!['customer', 'staff'].includes(role)) {
    return res.status(400).json({ error: 'Role must be customer or staff' });
  }

  const finalCode = userCode ? String(userCode).trim().toUpperCase() : await generateNextUserCode(role);
  const existing = await queryOne('SELECT id FROM users WHERE UPPER(user_code) = ?', [finalCode]);
  if (existing) {
    return res.status(409).json({ error: `User ID "${finalCode}" already exists` });
  }

  const plainPassword = password && String(password).trim() ? String(password).trim() : generateRandomPassword(8);
  const passwordHash = bcrypt.hashSync(plainPassword, 10);
  const now = new Date().toISOString();
  const id = makeId(role === 'staff' ? 'USR-STF' : 'USR-CUS');
  const finalType = role === 'staff' ? 'Staff' : (customerType ? String(customerType).trim() : 'Customer');

  await runSql(
    `INSERT INTO users (id, user_code, name, role, customer_type, phone, address, notes, password_hash, must_change_password, is_active, preferred_lang, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'en', ?, ?)`,
    [
      id,
      finalCode,
      String(name).trim(),
      role,
      finalType,
      String(phone).trim(),
      String(address || '').trim(),
      String(notes || '').trim(),
      passwordHash,
      now,
      now,
    ]
  );

  const created = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  const shopRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'shop_name_en'");
  const shopName = shopRow?.value || 'Sri Venkata Ramana Hardware and Plastic Ropes';

  const shareText =
    `Welcome to ${shopName}!\n` +
    `Name: ${created.name}\n` +
    `User ID: ${created.user_code}\n` +
    `Password: ${plainPassword}\n` +
    (originUrl ? `Website/App Link: ${originUrl}\n` : '') +
    `Note: You can change your password anytime using WhatsApp OTP.`;

  broadcastSync('users', 'created', { id });

  res.status(201).json({
    user: sanitizeUser(created),
    generatedCredentials: {
      name: created.name,
      userCode: created.user_code,
      password: plainPassword,
      phone: created.phone,
      whatsappShareUrl: buildWhatsAppShareUrl(created.phone, shareText),
      shareText,
    },
  });
}));

// PATCH /api/users/:id (Owner only)
router.patch('/:id', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const { name, customerType, phone, address, notes, isActive } = req.body || {};
  const now = new Date().toISOString();

  await runSql(
    `UPDATE users SET
      name = ?,
      customer_type = ?,
      phone = ?,
      address = ?,
      notes = ?,
      is_active = ?,
      updated_at = ?
     WHERE id = ?`,
    [
      name !== undefined ? String(name).trim() : user.name,
      customerType !== undefined ? String(customerType).trim() : user.customer_type,
      phone !== undefined ? String(phone).trim() : user.phone,
      address !== undefined ? String(address).trim() : user.address,
      notes !== undefined ? String(notes).trim() : user.notes,
      isActive !== undefined ? (isActive ? 1 : 0) : user.is_active,
      now,
      id,
    ]
  );

  const updated = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  broadcastSync('users', 'updated', { id });
  res.json({ user: sanitizeUser(updated) });
}));

// POST /api/users/:id/regenerate-password (Owner only)
router.post('/:id/regenerate-password', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { originUrl } = req.body || {};
  const user = await queryOne('SELECT * FROM users WHERE id = ?', [id]);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  const plainPassword = generateRandomPassword(8);
  const hash = bcrypt.hashSync(plainPassword, 10);
  await runSql('UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?', [
    hash,
    new Date().toISOString(),
    id,
  ]);

  const shopRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'shop_name_en'");
  const shopName = shopRow?.value || 'Sri Venkata Ramana Hardware and Plastic Ropes';
  const shareText =
    `${shopName} - Password Reset\n` +
    `Name: ${user.name}\n` +
    `User ID: ${user.user_code}\n` +
    `New Password: ${plainPassword}\n` +
    (originUrl ? `Link: ${originUrl}\n` : '') +
    `Use WhatsApp OTP in the app to set your own password.`;

  res.json({
    generatedCredentials: {
      name: user.name,
      userCode: user.user_code,
      password: plainPassword,
      phone: user.phone,
      whatsappShareUrl: buildWhatsAppShareUrl(user.phone, shareText),
      shareText,
    },
  });
}));

module.exports = router;
