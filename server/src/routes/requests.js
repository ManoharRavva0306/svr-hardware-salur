const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { db } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { makeId } = require('../utils/security');
const { broadcastSync } = require('../services/syncHub');
const { sendWhatsAppMessage } = require('../services/whatsappOtp');

const router = express.Router();

const UPLOAD_DIR = process.env.SVR_UPLOADS_DIR || path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg') || '.jpg';
    const safeExt = ext.replace(/[^a-zA-Z0-9.]/g, '').slice(0, 8) || '.jpg';
    cb(null, `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

function generateNextRequestCode() {
  const rows = db.prepare("SELECT request_code FROM product_requests WHERE request_code LIKE 'REQ-%'").all();
  let maxNum = 1000;
  for (const r of rows) {
    const m = r.request_code.match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `REQ-${maxNum + 1}`;
}

function formatRequest(row) {
  let imageUrls = [];
  try {
    imageUrls = JSON.parse(row.image_urls_json || '[]');
  } catch {
    imageUrls = [];
  }
  return {
    id: row.id,
    requestCode: row.request_code,
    customerId: row.customer_id,
    customerCode: row.customer_code,
    customerName: row.customer_name,
    customerType: row.customer_type,
    customerPhone: row.customer_phone,
    categoryId: row.category_id,
    categoryName: row.category_name,
    productId: row.product_id,
    productName: row.product_name,
    variantOrSpec: row.variant_or_spec,
    quantity: row.quantity,
    neededByDate: row.needed_by_date,
    notes: row.notes,
    imageUrls,
    status: row.status,
    expectedArrivalDate: row.expected_arrival_date,
    transportDetails: row.transport_details,
    updatedByName: row.updated_by_name || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// POST /api/requests/upload - upload product images from device gallery or live camera
router.post('/upload', authenticate, (req, res) => {
  upload.array('images', 5)(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed' });
    }
    const files = req.files || [];
    const urls = files.map((f) => `/uploads/${f.filename}`);
    res.json({ urls });
  });
});

// GET /api/requests - Customer sees their own; Owner & Staff see all (NO billing/pricing info)
router.get('/', authenticate, (req, res) => {
  const { status, q, customerType } = req.query;

  let sql = `
    SELECT
      r.*,
      u.user_code AS customer_code,
      u.name AS customer_name,
      u.customer_type,
      u.phone AS customer_phone,
      ub.name AS updated_by_name
    FROM product_requests r
    JOIN users u ON u.id = r.customer_id
    LEFT JOIN users ub ON ub.id = r.updated_by
    WHERE 1=1
  `;
  const params = [];

  if (req.user.role === 'customer') {
    sql += ' AND r.customer_id = ?';
    params.push(req.user.id);
  } else if (customerType && customerType !== 'ALL') {
    sql += ' AND LOWER(u.customer_type) = LOWER(?)';
    params.push(String(customerType));
  }

  if (status && status !== 'ALL') {
    sql += ' AND r.status = ?';
    params.push(String(status));
  }

  if (q && String(q).trim()) {
    const pat = `%${String(q).trim().toLowerCase()}%`;
    sql += `
      AND (
        LOWER(r.request_code) LIKE ? OR
        LOWER(r.product_name) LIKE ? OR
        LOWER(r.category_name) LIKE ? OR
        LOWER(u.name) LIKE ? OR
        LOWER(u.user_code) LIKE ? OR
        LOWER(r.notes) LIKE ?
      )
    `;
    params.push(pat, pat, pat, pat, pat, pat);
  }

  sql += ' ORDER BY r.updated_at DESC, r.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ requests: rows.map(formatRequest) });
});

// POST /api/requests - Customer (or Owner on behalf of a customer) places product request
router.post('/', authenticate, (req, res) => {
  const {
    customerId,
    userCode,
    categoryId,
    categoryName,
    productId,
    productName,
    variantOrSpec,
    quantity,
    neededByDate,
    notes,
    imageUrls,
  } = req.body || {};

  let targetCustomerId = req.user.id;
  if (req.user.role !== 'customer') {
    if (customerId) {
      targetCustomerId = customerId;
    } else if (userCode) {
      const cust = db
        .prepare("SELECT id FROM users WHERE UPPER(user_code) = ? AND role = 'customer'")
        .get(String(userCode).trim().toUpperCase());
      if (!cust) return res.status(404).json({ error: 'Customer User ID not found' });
      targetCustomerId = cust.id;
    } else {
      return res.status(400).json({ error: 'Customer User ID is required when staff/owner logs a request' });
    }
  }

  const finalProductName = String(productName || '').trim();
  const finalQty = String(quantity || '').trim();
  if (!finalProductName && (!Array.isArray(imageUrls) || imageUrls.length === 0)) {
    return res.status(400).json({ error: 'Please enter product name or attach a product photo' });
  }

  let resolvedCatName = String(categoryName || '').trim();
  if (categoryId) {
    const cat = db.prepare('SELECT name_en FROM categories WHERE id = ?').get(categoryId);
    if (cat && !resolvedCatName) resolvedCatName = cat.name_en;
  }
  if (!resolvedCatName) resolvedCatName = 'Other / Custom';

  const id = makeId('REQ');
  const requestCode = generateNextRequestCode();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO product_requests (
      id, request_code, customer_id, category_id, category_name, product_id, product_name,
      variant_or_spec, quantity, needed_by_date, notes, image_urls_json, status,
      expected_arrival_date, transport_details, updated_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ordered', '', '', ?, ?, ?)
  `).run(
    id,
    requestCode,
    targetCustomerId,
    categoryId || null,
    resolvedCatName,
    productId || null,
    finalProductName || 'Photo Product Request',
    String(variantOrSpec || '').trim(),
    finalQty || '1',
    String(neededByDate || '').trim(),
    String(notes || '').trim(),
    JSON.stringify(Array.isArray(imageUrls) ? imageUrls : []),
    req.user.id,
    now,
    now
  );

  const created = db
    .prepare(`
      SELECT r.*, u.user_code AS customer_code, u.name AS customer_name, u.customer_type, u.phone AS customer_phone, ub.name AS updated_by_name
      FROM product_requests r
      JOIN users u ON u.id = r.customer_id
      LEFT JOIN users ub ON ub.id = r.updated_by
      WHERE r.id = ?
    `)
    .get(id);

  broadcastSync('orders', 'created', { id, customerId: targetCustomerId });
  res.status(201).json({ request: formatRequest(created) });
});

// PATCH /api/requests/:id/status - Owner or Staff updates status, arrival date, transport details
router.patch('/:id/status', authenticate, requireRole('owner', 'staff'), async (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM product_requests WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order request not found' });

  const { status, expectedArrivalDate, transportDetails, notes } = req.body || {};

  let nextStatus = existing.status;
  if (status && ['ordered', 'arriving', 'received', 'dispatched'].includes(status)) {
    nextStatus = status;
  } else if (expectedArrivalDate && existing.status === 'ordered') {
    nextStatus = 'arriving';
  }

  const nextArrival =
    expectedArrivalDate !== undefined ? String(expectedArrivalDate).trim() : existing.expected_arrival_date;
  const nextTransport =
    transportDetails !== undefined ? String(transportDetails).trim() : existing.transport_details;
  const nextNotes = notes !== undefined ? String(notes).trim() : existing.notes;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE product_requests SET
      status = ?,
      expected_arrival_date = ?,
      transport_details = ?,
      notes = ?,
      updated_by = ?,
      updated_at = ?
    WHERE id = ?
  `).run(nextStatus, nextArrival, nextTransport, nextNotes, req.user.id, now, id);

  const updated = db
    .prepare(`
      SELECT r.*, u.user_code AS customer_code, u.name AS customer_name, u.customer_type, u.phone AS customer_phone, ub.name AS updated_by_name
      FROM product_requests r
      JOIN users u ON u.id = r.customer_id
      LEFT JOIN users ub ON ub.id = r.updated_by
      WHERE r.id = ?
    `)
    .get(id);

  const statusTextMap = {
    ordered: 'Ordered',
    arriving: 'Arriving Soon',
    received: 'Received (In Shop)',
    dispatched: 'Dispatched',
  };
  const shopName =
    db.prepare("SELECT value FROM shop_settings WHERE key = 'shop_name_en'").get()?.value ||
    'Sri Venkata Ramana Hardware & Plastic Ropes';
  const waMsg =
    `[${shopName}]\n` +
    `Hello ${updated.customer_name} (${updated.customer_code}),\n` +
    `Order Update (${updated.request_code}): ${updated.product_name} (${updated.quantity})\n` +
    `Status: ${statusTextMap[nextStatus] || nextStatus}\n` +
    (nextArrival ? `Expected / Reach Date: ${nextArrival}\n` : '') +
    (nextTransport ? `Transport Details: ${nextTransport}\n` : '') +
    `Thank you for shopping with us!`;

  const whatsappUpdate = await sendWhatsAppMessage({
    phone: updated.customer_phone,
    message: waMsg,
  });

  broadcastSync('orders', 'status_updated', { id, customerId: existing.customer_id });
  res.json({
    request: formatRequest(updated),
    whatsappUpdate: { ...whatsappUpdate, message: waMsg },
  });
});

module.exports = router;
