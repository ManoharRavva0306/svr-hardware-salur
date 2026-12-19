const express = require('express');
const { db } = require('../db');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { makeId } = require('../utils/security');
const { broadcastSync } = require('../services/syncHub');
const { sendWhatsAppMessage, buildWhatsAppShareUrl } = require('../services/whatsappOtp');

const router = express.Router();

function attachTargets(rows) {
  const targetStmt = db.prepare(`
    SELECT u.id, u.user_code, u.name, u.customer_type
    FROM announcement_targets t
    JOIN users u ON u.id = t.user_id
    WHERE t.announcement_id = ?
  `);

  return rows.map((r) => ({
    id: r.id,
    titleEn: r.title_en,
    titleTe: r.title_te,
    messageEn: r.message_en,
    messageTe: r.message_te,
    audienceType: r.audience_type,
    priority: r.priority,
    createdAt: r.created_at,
    targets: r.audience_type === 'specific_users' ? targetStmt.all(r.id).map((u) => ({
      id: u.id,
      userCode: u.user_code,
      name: u.name,
      customerType: u.customer_type,
    })) : [],
  }));
}

// GET /api/announcements - filtered by role and User ID
router.get('/', optionalAuth, (req, res) => {
  const { q, audienceType } = req.query;

  let sql = 'SELECT * FROM announcements a WHERE 1=1';
  const params = [];

  if (!req.user) {
    sql += " AND a.audience_type = 'all'";
  } else if (req.user.role === 'customer') {
    sql += `
      AND (
        a.audience_type IN ('all', 'customers')
        OR (a.audience_type = 'specific_users' AND EXISTS (
          SELECT 1 FROM announcement_targets t WHERE t.announcement_id = a.id AND t.user_id = ?
        ))
      )
    `;
    params.push(req.user.id);
  } else if (req.user.role === 'staff') {
    sql += `
      AND (
        a.audience_type IN ('all', 'staff')
        OR (a.audience_type = 'specific_users' AND EXISTS (
          SELECT 1 FROM announcement_targets t WHERE t.announcement_id = a.id AND t.user_id = ?
        ))
      )
    `;
    params.push(req.user.id);
  } else if (audienceType && audienceType !== 'ALL') {
    sql += ' AND a.audience_type = ?';
    params.push(String(audienceType));
  }

  if (q && String(q).trim()) {
    const pat = `%${String(q).trim().toLowerCase()}%`;
    sql += ' AND (LOWER(a.title_en) LIKE ? OR LOWER(a.title_te) LIKE ? OR LOWER(a.message_en) LIKE ? OR LOWER(a.message_te) LIKE ?)';
    params.push(pat, pat, pat, pat);
  }

  sql += ' ORDER BY a.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ announcements: attachTargets(rows) });
});

// POST /api/announcements (Owner only) - Common or specific 1, 2, or more User IDs
router.post('/', authenticate, requireRole('owner'), async (req, res) => {
  const {
    titleEn,
    titleTe,
    messageEn,
    messageTe,
    audienceType = 'all',
    priority = 'normal',
    targetUserIds = [],
    targetUserCodes = [],
  } = req.body || {};

  if (!titleEn || !messageEn) {
    return res.status(400).json({ error: 'Announcement title and message are required' });
  }

  const validAudience = ['all', 'customers', 'staff', 'specific_users'].includes(audienceType)
    ? audienceType
    : 'all';

  const resolvedUserIds = new Set(Array.isArray(targetUserIds) ? targetUserIds : []);
  if (Array.isArray(targetUserCodes) && targetUserCodes.length > 0) {
    const findUser = db.prepare('SELECT id FROM users WHERE UPPER(user_code) = ?');
    for (const code of targetUserCodes) {
      const u = findUser.get(String(code).trim().toUpperCase());
      if (u) resolvedUserIds.add(u.id);
    }
  }

  if (validAudience === 'specific_users' && resolvedUserIds.size === 0) {
    return res.status(400).json({ error: 'Please select at least 1 valid User ID for targeted announcements' });
  }

  const id = makeId('ANN');
  const now = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO announcements (id, title_en, title_te, message_en, message_te, audience_type, priority, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      String(titleEn).trim(),
      String(titleTe || titleEn).trim(),
      String(messageEn).trim(),
      String(messageTe || messageEn).trim(),
      validAudience,
      priority === 'important' ? 'important' : 'normal',
      req.user.id,
      now
    );

    if (validAudience === 'specific_users') {
      const insertTarget = db.prepare('INSERT OR IGNORE INTO announcement_targets (announcement_id, user_id) VALUES (?, ?)');
      for (const uid of resolvedUserIds) {
        insertTarget.run(id, uid);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const created = db.prepare('SELECT * FROM announcements WHERE id = ?').get(id);
  const formatted = attachTargets([created])[0];

  const shopName =
    db.prepare("SELECT value FROM shop_settings WHERE key = 'shop_name_en'").get()?.value ||
    'Sri Venkata Ramana Hardware & Plastic Ropes';
  const waText = `[${shopName}]\n*${formatted.titleEn}*\n${formatted.messageEn}`;

  const whatsappUpdates = [];
  if (validAudience === 'specific_users') {
    const getPhone = db.prepare('SELECT id, user_code, name, phone FROM users WHERE id = ?');
    for (const uid of resolvedUserIds) {
      const targetUser = getPhone.get(uid);
      if (targetUser) {
        const resWa = await sendWhatsAppMessage({
          phone: targetUser.phone,
          message: `Hello ${targetUser.name} (${targetUser.user_code}),\n${waText}`,
        });
        whatsappUpdates.push({
          userCode: targetUser.user_code,
          name: targetUser.name,
          phone: targetUser.phone,
          ...resWa,
        });
      }
    }
  } else {
    whatsappUpdates.push({
      userCode: validAudience.toUpperCase(),
      name: 'Broadcast Message',
      phone: '',
      channel: 'owner_relay',
      status: 'ready',
      whatsappUrl: buildWhatsAppShareUrl('', waText),
    });
  }

  broadcastSync('announcements', 'created', { id });
  res.status(201).json({ announcement: formatted, whatsappUpdates });
});

// DELETE /api/announcements/:id (Owner only)
router.delete('/:id', authenticate, requireRole('owner'), (req, res) => {
  db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
  broadcastSync('announcements', 'deleted', { id: req.params.id });
  res.json({ deleted: true });
});

module.exports = router;
