const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { signToken, sanitizeUser, authenticate, requireRole } = require('../middleware/auth');
const { generateOtpCode, hashOtp, maskPhone, makeId, normalizePhone } = require('../utils/security');
const { sendWhatsAppOtp, buildWhatsAppShareUrl } = require('../services/whatsappOtp');
const { broadcastSync } = require('../services/syncHub');

const router = express.Router();

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { userCode, password } = req.body || {};
  if (!userCode || !password) {
    return res.status(400).json({ error: 'User ID and Password are required' });
  }

  const normalizedCode = String(userCode).trim().toUpperCase();
  const user = db
    .prepare('SELECT * FROM users WHERE UPPER(user_code) = ?')
    .get(normalizedCode);

  if (!user || !user.is_active) {
    return res.status(401).json({ error: 'Invalid User ID or inactive account' });
  }

  const valid = bcrypt.compareSync(String(password), user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Incorrect Password' });
  }

  const accessMode =
    db.prepare("SELECT value FROM shop_settings WHERE key = 'access_mode'").get()?.value || 'owner_only';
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
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

// PATCH /api/auth/preferences
router.patch('/preferences', authenticate, (req, res) => {
  const { preferredLang } = req.body || {};
  if (preferredLang && ['en', 'te'].includes(preferredLang)) {
    db.prepare('UPDATE users SET preferred_lang = ?, updated_at = ? WHERE id = ?').run(
      preferredLang,
      new Date().toISOString(),
      req.user.id
    );
  }
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: sanitizeUser(updated) });
});

// POST /api/auth/otp/request
// Requests a WhatsApp OTP to the mobile number registered with the Owner for that User ID.
router.post('/otp/request', async (req, res) => {
  const { userCode, phone } = req.body || {};
  if (!userCode) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE UPPER(user_code) = ? AND is_active = 1')
    .get(String(userCode).trim().toUpperCase());

  if (!user) {
    return res.status(404).json({ error: 'User ID not found. Contact shop owner.' });
  }

  const accessMode =
    db.prepare("SELECT value FROM shop_settings WHERE key = 'access_mode'").get()?.value || 'owner_only';
  if (accessMode === 'owner_only' && user.role !== 'owner') {
    return res.status(403).json({
      error: 'Portal login is currently restricted to Owner only.',
    });
  }

  if (!user.phone) {
    return res.status(400).json({ error: 'No mobile number registered for this User ID. Contact shop owner.' });
  }

  // If user typed a mobile number to verify identity, make sure last 10 digits match registered phone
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

  const settingsRow = db
    .prepare("SELECT value FROM shop_settings WHERE key = 'shop_name_en'")
    .get();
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

  // Store OTP preview only for owner relay / dev testing so owner can forward via wa.me if API keys aren't set
  const otpPreview =
    delivery.channel === 'owner_relay' || delivery.status !== 'sent' ? otp : '';

  const otpId = makeId('OTP');
  db.prepare(`
    INSERT INTO otp_requests (id, user_id, user_code, phone, otp_hash, otp_preview, purpose, delivery_channel, delivery_status, delivery_detail, expires_at, attempts, verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'password_change', ?, ?, ?, ?, 0, 0, ?)
  `).run(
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
    now.toISOString()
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
});

// POST /api/auth/otp/verify-reset
router.post('/otp/verify-reset', (req, res) => {
  const { userCode, otp, newPassword } = req.body || {};
  if (!userCode || !otp || !newPassword) {
    return res.status(400).json({ error: 'User ID, OTP, and new password are required' });
  }
  if (String(newPassword).length < 4) {
    return res.status(400).json({ error: 'New password must be at least 4 characters' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE UPPER(user_code) = ? AND is_active = 1')
    .get(String(userCode).trim().toUpperCase());

  if (!user) {
    return res.status(404).json({ error: 'User ID not found' });
  }

  const otpReq = db
    .prepare(`
      SELECT * FROM otp_requests
      WHERE user_id = ? AND verified = 0
      ORDER BY created_at DESC
      LIMIT 1
    `)
    .get(user.id);

  if (!otpReq) {
    return res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
  }

  if (new Date(otpReq.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'OTP expired. Please request a new WhatsApp OTP.' });
  }

  if (otpReq.attempts >= 5) {
    return res.status(429).json({ error: 'Too many invalid OTP attempts. Request a new OTP.' });
  }

  const candidateHash = hashOtp(String(otp).trim());
  if (candidateHash !== otpReq.otp_hash) {
    db.prepare('UPDATE otp_requests SET attempts = attempts + 1 WHERE id = ?').run(otpReq.id);
    return res.status(400).json({ error: 'Invalid OTP code' });
  }

  const newHash = bcrypt.hashSync(String(newPassword), 10);
  const now = new Date().toISOString();

  db.prepare("UPDATE otp_requests SET verified = 1, otp_preview = '' WHERE id = ?").run(otpReq.id);
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?').run(
    newHash,
    now,
    user.id
  );

  const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  const token = signToken(updatedUser);

  res.json({
    message: 'Password updated successfully via WhatsApp OTP!',
    token,
    user: sanitizeUser(updatedUser),
  });
});

// GET /api/auth/otp/pending (Owner only — view OTP requests & 1-click WhatsApp send link)
router.get('/otp/pending', authenticate, requireRole('owner'), (req, res) => {
  const rows = db
    .prepare(`
      SELECT o.*, u.name AS user_name, u.role AS user_role
      FROM otp_requests o
      JOIN users u ON u.id = o.user_id
      WHERE o.verified = 0
      ORDER BY o.created_at DESC
      LIMIT 30
    `)
    .all();

  const shopName =
    db.prepare("SELECT value FROM shop_settings WHERE key = 'shop_name_en'").get()?.value ||
    'Sri Venkata Ramana Hardware';

  const formatted = rows.map((r) => {
    const expired = new Date(r.expires_at).getTime() < Date.now();
    const msg = r.otp_preview
      ? `[${shopName}]\nHello ${r.user_name} (${r.user_code}),\nYour OTP to change your password is: ${r.otp_preview}\nValid for 10 minutes.`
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
      expired,
      expiresAt: r.expires_at,
      createdAt: r.created_at,
      whatsappShareUrl: msg ? buildWhatsAppShareUrl(r.phone, msg) : null,
    };
  });

  res.json({ otpRequests: formatted });
});

module.exports = router;
