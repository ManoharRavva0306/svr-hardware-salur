const express = require('express');
const bcrypt = require('bcryptjs');
const { queryAll, queryOne, runSql } = require('../db');
const { signToken, sanitizeUser, asyncHandler, authenticate, requireRole } = require('../middleware/auth');
const { generateOtpCode, hashOtp, maskPhone, makeId, normalizePhone } = require('../utils/security');
const { sendWhatsAppOtp, buildWhatsAppShareUrl } = require('../services/whatsappOtp');
const { broadcastSync } = require('../services/syncHub');

const router = express.Router();

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const { userCode, password } = req.body || {};
  if (!userCode || !password) {
    return res.status(400).json({ error: 'User ID and Password are required' });
  }

  const normalizedCode = String(userCode).trim().toUpperCase();
  const user = await queryOne('SELECT * FROM users WHERE UPPER(user_code) = ?', [normalizedCode]);

  if (!user || !user.is_active) {
    return res.status(401).json({ error: 'Invalid User ID or inactive account' });
  }

  const valid = bcrypt.compareSync(String(password), user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Incorrect Password' });
  }

  const accessRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'access_mode'");
  const accessMode = accessRow?.value || 'owner_only';
  if (accessMode === 'owner_only' && user.role !== 'owner') {
    return res.status(403).json({
      error: 'Portal login is currently restricted to Owner only. Contact Sri Venkata Ramana Hardware.',
    });
  }

  const token = signToken(user);
  res.json({
    token,
    user: sanitizeUser(user),
  });
}));

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

// PATCH /api/auth/preferences
router.patch('/preferences', authenticate, asyncHandler(async (req, res) => {
  const { preferredLang } = req.body || {};
  if (preferredLang && ['en', 'te'].includes(preferredLang)) {
    await runSql('UPDATE users SET preferred_lang = ?, updated_at = ? WHERE id = ?', [
      preferredLang,
      new Date().toISOString(),
      req.user.id,
    ]);
  }
  const updated = await queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: sanitizeUser(updated) });
}));

// POST /api/auth/otp/request
router.post('/otp/request', asyncHandler(async (req, res) => {
  const { userCode, phone } = req.body || {};
  if (!userCode) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  const user = await queryOne(
    'SELECT * FROM users WHERE UPPER(user_code) = ? AND is_active = 1',
    [String(userCode).trim().toUpperCase()]
  );

  if (!user) {
    return res.status(404).json({ error: 'User ID not found. Contact shop owner.' });
  }

  const accessRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'access_mode'");
  const accessMode = accessRow?.value || 'owner_only';
  if (accessMode === 'owner_only' && user.role !== 'owner') {
    return res.status(403).json({
      error: 'Portal login is currently restricted to Owner only.',
    });
  }

  if (!user.phone) {
    return res.status(400).json({ error: 'No mobile number registered for this User ID. Contact shop owner.' });
  }

  if (phone && String(phone).trim()) {
    const inputNorm = normalizePhone(phone);
    const storedNorm = normalizePhone(user.phone);
    if (inputNorm.slice(-10) !== storedNorm.slice(-10)) {
      return res.status(400).json({
        error: 'Entered mobile number does not match the number registered with the owner.',
      });
    }
  }

  const otp = generateOtpCode();
  const otpHash = hashOtp(otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

  const settingsRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'shop_name_en'");
  const shopName = settingsRow?.value || 'Sri Venkata Ramana Hardware';

  const delivery = await sendWhatsAppOtp({
    phone: user.phone,
    userName: user.name,
    userCode: user.user_code,
    otp,
    shopName,
  });

  const devPreviewEnabled =
    (process.env.OTP_DEV_PREVIEW || 'true') === 'true' &&
    process.env.NODE_ENV !== 'production';

  const otpPreview =
    delivery.channel === 'owner_relay' || delivery.status !== 'sent' ? otp : '';

  const otpId = makeId('OTP');
  await runSql(
    `INSERT INTO otp_requests (id, user_id, user_code, phone, otp_hash, otp_preview, purpose, delivery_channel, delivery_status, delivery_detail, expires_at, attempts, verified, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'password_change', ?, ?, ?, ?, 0, 0, ?)`,
    [
      otpId,
      user.id,
      user.user_code,
      user.phone,
      otpHash,
      otpPreview,
      delivery.channel,
      delivery.status,
      delivery.detail,
      expiresAt,
      now.toISOString(),
    ]
  );

  broadcastSync('otp', 'created', { id: otpId });

  const response = {
    message:
      delivery.status === 'sent'
        ? `WhatsApp OTP sent to ${maskPhone(user.phone)}`
        : `WhatsApp OTP generated for ${maskPhone(user.phone)}. Ask shop owner or check WhatsApp if API is connected.`,
    maskedPhone: maskPhone(user.phone),
    channel: delivery.channel,
    deliveryStatus: delivery.status,
    expiresInMinutes: 10,
  };

  if (devPreviewEnabled && otpPreview) {
    response.devOtpPreview = otpPreview;
  }

  res.json(response);
}));

// POST /api/auth/otp/verify-reset
router.post('/otp/verify-reset', asyncHandler(async (req, res) => {
  const { userCode, otp, newPassword } = req.body || {};
  if (!userCode || !otp || !newPassword) {
    return res.status(400).json({ error: 'User ID, OTP, and new password are required' });
  }
  if (String(newPassword).length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters' });
  }

  const user = await queryOne(
    'SELECT * FROM users WHERE UPPER(user_code) = ? AND is_active = 1',
    [String(userCode).trim().toUpperCase()]
  );

  if (!user) {
    return res.status(404).json({ error: 'User ID not found' });
  }

  const otpReq = await queryOne(
    `SELECT * FROM otp_requests
     WHERE user_id = ? AND verified = 0
     ORDER BY created_at DESC
     LIMIT 1`,
    [user.id]
  );

  if (!otpReq) {
    return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
  }

  if (new Date(otpReq.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'OTP expired. Please request a new WhatsApp OTP.' });
  }

  if (Number(otpReq.attempts) >= 5) {
    return res.status(429).json({ error: 'Too many invalid OTP attempts. Request a new OTP.' });
  }

  const candidateHash = hashOtp(String(otp).trim());
  if (candidateHash !== otpReq.otp_hash) {
    await runSql('UPDATE otp_requests SET attempts = attempts + 1 WHERE id = ?', [otpReq.id]);
    return res.status(400).json({ error: 'Invalid OTP code' });
  }

  const newHash = bcrypt.hashSync(String(newPassword), 10);
  const now = new Date().toISOString();

  await runSql("UPDATE otp_requests SET verified = 1, otp_preview = '' WHERE id = ?", [otpReq.id]);
  await runSql('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?', [
    newHash,
    now,
    user.id,
  ]);

  const updatedUser = await queryOne('SELECT * FROM users WHERE id = ?', [user.id]);
  const token = signToken(updatedUser);

  res.json({
    message: 'Password updated successfully via WhatsApp OTP!',
    token,
    user: sanitizeUser(updatedUser),
  });
}));

function formatOtpRow(r, shopName) {
  const expired = new Date(r.expires_at).getTime() < Date.now();
  const msg = r.otp_preview
    ? `[${shopName}]\nHello ${r.user_name} (${r.user_code}),\nYour OTP to change your password is: ${r.otp_preview}\nValid for 10-15 minutes.`
    : '';
  return {
    id: r.id,
    userCode: r.user_code,
    userName: r.user_name,
    userRole: r.user_role,
    phone: r.phone,
    otpCode: r.otp_preview || null,
    deliveryChannel: r.delivery_channel,
    deliveryStatus: r.delivery_status,
    deliveryDetail: r.delivery_detail,
    approvedBy: r.approved_by || '',
    expired,
    expiresAt: r.expires_at,
    createdAt: r.created_at,
    whatsappShareUrl: msg ? buildWhatsAppShareUrl(r.phone, msg) : null,
  };
}

// GET /api/auth/otp/pending (Owner & Staff)
router.get('/otp/pending', authenticate, requireRole('owner', 'staff'), asyncHandler(async (req, res) => {
  const onlyNonOwner = req.user.role === 'staff' ? " AND u.role != 'owner'" : '';
  const rows = await queryAll(`
    SELECT o.*, u.name AS user_name, u.role AS user_role
    FROM otp_requests o
    JOIN users u ON u.id = o.user_id
    WHERE o.verified = 0${onlyNonOwner}
    ORDER BY o.created_at DESC
    LIMIT 40
  `);

  const shopRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'shop_name_en'");
  const shopName = shopRow?.value || 'Sri Venkata Ramana Hardware';

  res.json({ otpRequests: rows.map((r) => formatOtpRow(r, shopName)) });
}));

// POST /api/auth/otp/generate-for-user (Owner & Staff can create/approve OTP for users)
router.post('/otp/generate-for-user', authenticate, requireRole('owner', 'staff'), asyncHandler(async (req, res) => {
  const { userCode } = req.body || {};
  if (!userCode || !String(userCode).trim()) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  const targetUser = await queryOne(
    'SELECT * FROM users WHERE UPPER(user_code) = ? AND is_active = 1',
    [String(userCode).trim().toUpperCase()]
  );
  if (!targetUser) {
    return res.status(404).json({ error: 'Active User ID not found' });
  }
  if (req.user.role === 'staff' && targetUser.role === 'owner') {
    return res.status(403).json({ error: 'Staff cannot create OTP for Owner account' });
  }
  if (!targetUser.phone) {
    return res.status(400).json({ error: 'No mobile number registered for this User ID' });
  }

  const otp = generateOtpCode();
  const otpHash = hashOtp(otp);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  const shopRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'shop_name_en'");
  const shopName = shopRow?.value || 'Sri Venkata Ramana Hardware';

  const delivery = await sendWhatsAppOtp({
    phone: targetUser.phone,
    userName: targetUser.name,
    userCode: targetUser.user_code,
    otp,
    shopName,
  });

  // Clear older unverified OTPs for same user so queue stays clean
  await runSql('UPDATE otp_requests SET verified = -1 WHERE user_id = ? AND verified = 0', [targetUser.id]);

  const otpId = makeId('OTP');
  const approverLabel = `${req.user.name} (${req.user.user_code})`;
  await runSql(
    `INSERT INTO otp_requests
      (id, user_id, user_code, phone, otp_hash, otp_preview, purpose, delivery_channel, delivery_status, delivery_detail, approved_by, expires_at, attempts, verified, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'password_change', ?, ?, ?, ?, ?, 0, 0, ?)`,
    [
      otpId,
      targetUser.id,
      targetUser.user_code,
      targetUser.phone,
      otpHash,
      otp,
      delivery.channel,
      delivery.status === 'sent' ? 'sent' : 'approved',
      `Created by ${approverLabel}`,
      approverLabel,
      expiresAt,
      now.toISOString(),
    ]
  );

  const createdRow = await queryOne(
    `SELECT o.*, u.name AS user_name, u.role AS user_role
     FROM otp_requests o JOIN users u ON u.id = o.user_id
     WHERE o.id = ?`,
    [otpId]
  );

  broadcastSync('otp', 'created', { id: otpId });
  res.status(201).json({ otpRequest: formatOtpRow(createdRow, shopName) });
}));

// POST /api/auth/otp/:id/approve (Owner & Staff approve & mark sent)
router.post('/otp/:id/approve', authenticate, requireRole('owner', 'staff'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const row = await queryOne(
    `SELECT o.*, u.name AS user_name, u.role AS user_role
     FROM otp_requests o JOIN users u ON u.id = o.user_id
     WHERE o.id = ?`,
    [id]
  );
  if (!row) {
    return res.status(404).json({ error: 'OTP request not found' });
  }
  if (req.user.role === 'staff' && row.user_role === 'owner') {
    return res.status(403).json({ error: 'Staff cannot approve Owner OTP requests' });
  }

  const shopRow = await queryOne("SELECT value FROM shop_settings WHERE key = 'shop_name_en'");
  const shopName = shopRow?.value || 'Sri Venkata Ramana Hardware';
  const approverLabel = `${req.user.name} (${req.user.user_code})`;

  await runSql(
    "UPDATE otp_requests SET delivery_status = 'approved', approved_by = ?, delivery_detail = ? WHERE id = ?",
    [approverLabel, `Approved by ${approverLabel}`, id]
  );

  const updated = await queryOne(
    `SELECT o.*, u.name AS user_name, u.role AS user_role
     FROM otp_requests o JOIN users u ON u.id = o.user_id
     WHERE o.id = ?`,
    [id]
  );

  broadcastSync('otp', 'updated', { id });
  res.json({ otpRequest: formatOtpRow(updated, shopName) });
}));

// DELETE /api/auth/otp/:id (Dismiss / clear OTP request)
router.delete('/otp/:id', authenticate, requireRole('owner', 'staff'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const row = await queryOne(
    `SELECT o.id, u.role AS user_role FROM otp_requests o JOIN users u ON u.id = o.user_id WHERE o.id = ?`,
    [id]
  );
  if (!row) return res.status(404).json({ error: 'OTP request not found' });
  if (req.user.role === 'staff' && row.user_role === 'owner') {
    return res.status(403).json({ error: 'Staff cannot modify Owner OTP requests' });
  }
  await runSql('UPDATE otp_requests SET verified = -1 WHERE id = ?', [id]);
  broadcastSync('otp', 'deleted', { id });
  res.json({ dismissed: true });
}));

module.exports = router;
