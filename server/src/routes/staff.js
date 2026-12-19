const express = require('express');
const { db } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { makeId } = require('../utils/security');
const { broadcastSync } = require('../services/syncHub');

const router = express.Router();

function generateNextShopReqCode() {
  const rows = db.prepare("SELECT request_code FROM staff_shop_requests WHERE request_code LIKE 'SHOP-%'").all();
  let maxNum = 100;
  for (const r of rows) {
    const m = r.request_code.match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `SHOP-${maxNum + 1}`;
}

// --- Wanting Products for Shop ---
// GET /api/staff/shop-requests (Owner & Staff)
router.get('/shop-requests', authenticate, requireRole('owner', 'staff'), (req, res) => {
  const { status, q } = req.query;
  let sql = `
    SELECT s.*, u.user_code AS staff_code, u.name AS staff_name
    FROM staff_shop_requests s
    JOIN users u ON u.id = s.staff_id
    WHERE 1=1
  `;
  const params = [];

  if (status && status !== 'ALL') {
    sql += ' AND s.status = ?';
    params.push(String(status));
  }
  if (q && String(q).trim()) {
    const pat = `%${String(q).trim().toLowerCase()}%`;
    sql += ' AND (LOWER(s.product_name) LIKE ? OR LOWER(s.category_name) LIKE ? OR LOWER(u.name) LIKE ?)';
    params.push(pat, pat, pat);
  }

  sql += ' ORDER BY s.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({
    shopRequests: rows.map((r) => ({
      id: r.id,
      requestCode: r.request_code,
      staffId: r.staff_id,
      staffCode: r.staff_code,
      staffName: r.staff_name,
      categoryName: r.category_name,
      productName: r.product_name,
      quantity: r.quantity,
      urgency: r.urgency,
      notes: r.notes,
      imageUrl: r.image_url,
      status: r.status,
      ownerNote: r.owner_note,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
});

// POST /api/staff/shop-requests (Staff & Owner)
router.post('/shop-requests', authenticate, requireRole('owner', 'staff'), (req, res) => {
  const { categoryName, productName, quantity, urgency, notes, imageUrl } = req.body || {};
  if (!productName || !String(productName).trim()) {
    return res.status(400).json({ error: 'Product name is required' });
  }

  const id = makeId('SREQ');
  const requestCode = generateNextShopReqCode();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO staff_shop_requests (id, request_code, staff_id, category_name, product_name, quantity, urgency, notes, image_url, status, owner_note, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?, ?)
  `).run(
    id,
    requestCode,
    req.user.id,
    String(categoryName || 'General').trim(),
    String(productName).trim(),
    String(quantity || '1').trim(),
    urgency === 'urgent' ? 'urgent' : 'normal',
    String(notes || '').trim(),
    String(imageUrl || '').trim(),
    now,
    now
  );

  const created = db
    .prepare(`
      SELECT s.*, u.user_code AS staff_code, u.name AS staff_name
      FROM staff_shop_requests s JOIN users u ON u.id = s.staff_id
      WHERE s.id = ?
    `)
    .get(id);

  broadcastSync('staff_requests', 'created', { id });
  res.status(201).json({
    shopRequest: {
      id: created.id,
      requestCode: created.request_code,
      staffId: created.staff_id,
      staffCode: created.staff_code,
      staffName: created.staff_name,
      categoryName: created.category_name,
      productName: created.product_name,
      quantity: created.quantity,
      urgency: created.urgency,
      notes: created.notes,
      imageUrl: created.image_url,
      status: created.status,
      ownerNote: created.owner_note,
      createdAt: created.created_at,
      updatedAt: created.updated_at,
    },
  });
});

// PATCH /api/staff/shop-requests/:id (Owner only)
router.patch('/shop-requests/:id', authenticate, requireRole('owner'), (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM staff_shop_requests WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Shop wanting request not found' });

  const { status, ownerNote } = req.body || {};
  const nextStatus =
    status && ['pending', 'acknowledged', 'ordered_for_shop', 'stocked'].includes(status)
      ? status
      : existing.status;

  db.prepare('UPDATE staff_shop_requests SET status = ?, owner_note = ?, updated_at = ? WHERE id = ?').run(
    nextStatus,
    ownerNote !== undefined ? String(ownerNote).trim() : existing.owner_note,
    new Date().toISOString(),
    id
  );

  broadcastSync('staff_requests', 'updated', { id });
  res.json({ updated: true, status: nextStatus });
});

// --- Staff Attendance ---
// GET /api/staff/attendance
// - Owner: sees all staff for selected date (?date=YYYY-MM-DD) or history (?month=YYYY-MM&staffId=...)
// - Staff: sees ONLY their own attendance for selected date or month!
router.get('/attendance', authenticate, requireRole('owner', 'staff'), (req, res) => {
  const date = req.query.date ? String(req.query.date).slice(0, 10) : null;
  const month = req.query.month ? String(req.query.month).slice(0, 7) : null;
  const staffIdParam = req.query.staffId ? String(req.query.staffId) : null;

  if (req.user.role === 'staff') {
    if (date) {
      const record = db
        .prepare('SELECT * FROM staff_attendance WHERE staff_id = ? AND attendance_date = ?')
        .get(req.user.id, date);
      return res.json({
        date,
        record: record
          ? {
              id: record.id,
              staffId: record.staff_id,
              attendanceDate: record.attendance_date,
              status: record.status,
              note: record.note,
              updatedAt: record.updated_at,
            }
          : null,
      });
    }

    let sql = 'SELECT * FROM staff_attendance WHERE staff_id = ?';
    const params = [req.user.id];
    if (month) {
      sql += ' AND substr(attendance_date, 1, 7) = ?';
      params.push(month);
    }
    sql += ' ORDER BY attendance_date DESC LIMIT 60';
    const records = db.prepare(sql).all(...params);
    return res.json({
      records: records.map((r) => ({
        id: r.id,
        staffId: r.staff_id,
        attendanceDate: r.attendance_date,
        status: r.status,
        note: r.note,
        updatedAt: r.updated_at,
      })),
    });
  }

  // Owner view
  const staffMembers = db
    .prepare("SELECT id, user_code, name, phone, is_active FROM users WHERE role = 'staff' ORDER BY user_code ASC")
    .all();

  if (date) {
    const dayRecords = db
      .prepare('SELECT * FROM staff_attendance WHERE attendance_date = ?')
      .all(date);
    const map = new Map(dayRecords.map((r) => [r.staff_id, r]));
    return res.json({
      date,
      roster: staffMembers.map((s) => {
        const rec = map.get(s.id);
        return {
          staffId: s.id,
          userCode: s.user_code,
          name: s.name,
          phone: s.phone,
          isActive: Boolean(s.is_active),
          status: rec ? rec.status : 'unmarked',
          note: rec ? rec.note : '',
          updatedAt: rec ? rec.updated_at : null,
        };
      }),
    });
  }

  let sql = `
    SELECT a.*, u.user_code, u.name AS staff_name
    FROM staff_attendance a
    JOIN users u ON u.id = a.staff_id
    WHERE 1=1
  `;
  const params = [];
  if (staffIdParam) {
    sql += ' AND a.staff_id = ?';
    params.push(staffIdParam);
  }
  if (month) {
    sql += ' AND substr(a.attendance_date, 1, 7) = ?';
    params.push(month);
  }
  sql += ' ORDER BY a.attendance_date DESC LIMIT 200';
  const rows = db.prepare(sql).all(...params);
  res.json({
    staffMembers: staffMembers.map((s) => ({
      id: s.id,
      userCode: s.user_code,
      name: s.name,
      phone: s.phone,
    })),
    records: rows.map((r) => ({
      id: r.id,
      staffId: r.staff_id,
      userCode: r.user_code,
      staffName: r.staff_name,
      attendanceDate: r.attendance_date,
      status: r.status,
      note: r.note,
      updatedAt: r.updated_at,
    })),
  });
});

// POST /api/staff/attendance (Owner only) - End-of-day Present / Absent marking
router.post('/attendance', authenticate, requireRole('owner'), (req, res) => {
  const { attendanceDate, entries, staffId, status, note } = req.body || {};
  const targetDate = String(attendanceDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

  const list = Array.isArray(entries)
    ? entries
    : staffId && status
      ? [{ staffId, status, note }]
      : [];

  if (list.length === 0) {
    return res.status(400).json({ error: 'Attendance entries are required' });
  }

  const now = new Date().toISOString();
  const upsert = db.prepare(`
    INSERT INTO staff_attendance (id, staff_id, attendance_date, status, note, marked_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(staff_id, attendance_date) DO UPDATE SET
      status = excluded.status,
      note = excluded.note,
      marked_by = excluded.marked_by,
      updated_at = excluded.updated_at
  `);

  db.exec('BEGIN');
  try {
    for (const entry of list) {
      if (!entry.staffId || !['present', 'absent'].includes(entry.status)) continue;
      upsert.run(
        makeId('ATT'),
        entry.staffId,
        targetDate,
        entry.status,
        String(entry.note || '').trim(),
        req.user.id,
        now
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  broadcastSync('attendance', 'updated', { id: targetDate });
  res.json({ saved: true, date: targetDate });
});

module.exports = router;
