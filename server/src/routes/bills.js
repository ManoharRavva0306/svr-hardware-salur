const express = require('express');
const { db } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { makeId } = require('../utils/security');
const { broadcastSync } = require('../services/syncHub');
const { sendWhatsAppMessage } = require('../services/whatsappOtp');

function getCustomerBalance(customerId) {
  const row = db
    .prepare('SELECT COALESCE(SUM(credit_added), 0) AS bal FROM bills WHERE customer_id = ?')
    .get(customerId);
  return Number(row?.bal || 0);
}

async function notifyCustomerBillWhatsApp(customer, bill) {
  const shopName =
    db.prepare("SELECT value FROM shop_settings WHERE key = 'shop_name_en'").get()?.value ||
    'Sri Venkata Ramana Hardware & Plastic Ropes';
  const netBalance = getCustomerBalance(customer.id);
  const typeLabel =
    bill.billType === 'payment'
      ? 'Payment Received'
      : bill.billType === 'auto_bill'
        ? 'Digital Bill'
        : 'Daily Credit Entry';
  const message =
    `[${shopName}]\n` +
    `Hello ${customer.name} (${customer.user_code}),\n` +
    `${typeLabel} - ${bill.billNumber}\n` +
    `Date: ${bill.billDate.slice(0, 10)}\n` +
    `Amount: Rs.${bill.totalAmount} | Paid: Rs.${bill.paidAmount}\n` +
    (bill.personWhoTook ? `Person Who Took: ${bill.personWhoTook}\n` : '') +
    (bill.description ? `Note: ${bill.description}\n` : '') +
    `Updated Credit Balance: Rs.${netBalance}`;
  const result = await sendWhatsAppMessage({ phone: customer.phone, message });
  return { ...result, message, netBalance };
}

const router = express.Router();

// STRICT SECURITY RULE: Staff can NEVER access any billing or credit endpoints!
router.use(authenticate, requireRole('owner', 'customer'));

function generateNextBillNumber() {
  const year = new Date().getFullYear();
  const prefix = `SVR-${year}-`;
  const rows = db
    .prepare('SELECT bill_number FROM bills WHERE bill_number LIKE ?')
    .all(`${prefix}%`);
  let maxNum = 0;
  for (const r of rows) {
    const match = r.bill_number.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

function resolveCustomer(customerId, userCode) {
  if (customerId) {
    return db.prepare("SELECT * FROM users WHERE id = ? AND role = 'customer'").get(customerId);
  }
  if (userCode) {
    return db
      .prepare("SELECT * FROM users WHERE UPPER(user_code) = ? AND role = 'customer'")
      .get(String(userCode).trim().toUpperCase());
  }
  return null;
}

function attachBillItems(bills) {
  if (!bills.length) return [];
  const itemStmt = db.prepare('SELECT * FROM bill_items WHERE bill_id = ?');
  return bills.map((b) => ({
    id: b.id,
    billNumber: b.bill_number,
    customerId: b.customer_id,
    customerCode: b.customer_code,
    customerName: b.customer_name,
    customerType: b.customer_type,
    customerPhone: b.customer_phone,
    billType: b.bill_type,
    totalAmount: Number(b.total_amount),
    paidAmount: Number(b.paid_amount),
    creditAdded: Number(b.credit_added),
    paymentMode: b.payment_mode,
    personWhoTook: b.person_who_took,
    description: b.description,
    billDate: b.bill_date,
    createdAt: b.created_at,
    items: itemStmt.all(b.id).map((it) => ({
      id: it.id,
      productId: it.product_id,
      productName: it.product_name,
      categoryName: it.category_name,
      variantLabel: it.variant_label,
      weightKg: Number(it.weight_kg || 0),
      quantity: Number(it.quantity || 1),
      unitPrice: Number(it.unit_price || 0),
      perKgPrice: Number(it.per_kg_price || 0),
      lineTotal: Number(it.line_total || 0),
      pricingNote: it.pricing_note,
    })),
  }));
}

// GET /api/bills - Owner gets filtered shop bills; Customer strictly gets only their own bills
router.get('/', (req, res) => {
  const { customerId, userCode, customerType, billType, q, fromDate, toDate } = req.query;

  let sql = `
    SELECT b.*, u.user_code AS customer_code, u.name AS customer_name, u.customer_type, u.phone AS customer_phone
    FROM bills b
    JOIN users u ON u.id = b.customer_id
    WHERE 1=1
  `;
  const params = [];

  if (req.user.role === 'customer') {
    sql += ' AND b.customer_id = ?';
    params.push(req.user.id);
  } else {
    if (customerId) {
      sql += ' AND b.customer_id = ?';
      params.push(String(customerId));
    }
    if (userCode) {
      sql += ' AND UPPER(u.user_code) = ?';
      params.push(String(userCode).trim().toUpperCase());
    }
    if (customerType && customerType !== 'ALL') {
      sql += ' AND LOWER(u.customer_type) = LOWER(?)';
      params.push(String(customerType));
    }
  }

  if (billType && ['auto_bill', 'manual_credit', 'payment'].includes(billType)) {
    sql += ' AND b.bill_type = ?';
    params.push(billType);
  }
  if (fromDate) {
    sql += ' AND substr(b.bill_date, 1, 10) >= ?';
    params.push(String(fromDate).slice(0, 10));
  }
  if (toDate) {
    sql += ' AND substr(b.bill_date, 1, 10) <= ?';
    params.push(String(toDate).slice(0, 10));
  }
  if (q && String(q).trim()) {
    const pat = `%${String(q).trim().toLowerCase()}%`;
    sql += `
      AND (
        LOWER(b.bill_number) LIKE ? OR
        LOWER(u.user_code) LIKE ? OR
        LOWER(u.name) LIKE ? OR
        LOWER(b.person_who_took) LIKE ? OR
        LOWER(b.description) LIKE ? OR
        EXISTS (SELECT 1 FROM bill_items bi WHERE bi.bill_id = b.id AND LOWER(bi.product_name) LIKE ?)
      )
    `;
    params.push(pat, pat, pat, pat, pat, pat);
  }

  sql += ' ORDER BY b.bill_date DESC, b.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  const bills = attachBillItems(rows);

  const summary = bills.reduce(
    (acc, b) => {
      if (b.billType !== 'payment') acc.totalBilled += b.totalAmount;
      acc.totalPaid += b.paidAmount;
      acc.netCreditBalance += b.creditAdded;
      return acc;
    },
    { totalBilled: 0, totalPaid: 0, netCreditBalance: 0 }
  );

  res.json({ bills, summary });
});

// GET /api/bills/:id
router.get('/:id', (req, res) => {
  const row = db
    .prepare(`
      SELECT b.*, u.user_code AS customer_code, u.name AS customer_name, u.customer_type, u.phone AS customer_phone, u.address AS customer_address
      FROM bills b
      JOIN users u ON u.id = b.customer_id
      WHERE b.id = ?
    `)
    .get(req.params.id);

  if (!row) return res.status(404).json({ error: 'Bill not found' });
  if (req.user.role === 'customer' && row.customer_id !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  const [bill] = attachBillItems([row]);
  bill.customerAddress = row.customer_address;
  res.json({ bill });
});

// POST /api/bills/manual-credit (Owner only) - Daily credit entry by User ID
router.post('/manual-credit', requireRole('owner'), async (req, res) => {
  const { customerId, userCode, amount, personWhoTook, description, billDate } = req.body || {};
  const customer = resolveCustomer(customerId, userCode);
  if (!customer) {
    return res.status(404).json({ error: 'Customer User ID not found' });
  }

  const totalAmount = Number(amount);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    return res.status(400).json({ error: 'Valid credit amount (> 0) is required' });
  }
  if (!personWhoTook || !String(personWhoTook).trim()) {
    return res.status(400).json({ error: 'Please specify the person who took the goods' });
  }

  const id = makeId('BILL');
  const billNumber = generateNextBillNumber();
  const now = new Date().toISOString();
  const finalDate = billDate ? String(billDate) : now;

  db.prepare(`
    INSERT INTO bills (id, bill_number, customer_id, bill_type, total_amount, paid_amount, credit_added, payment_mode, person_who_took, description, bill_date, created_by, created_at)
    VALUES (?, ?, ?, 'manual_credit', ?, 0, ?, 'credit', ?, ?, ?, ?, ?)
  `).run(
    id,
    billNumber,
    customer.id,
    totalAmount,
    totalAmount,
    String(personWhoTook).trim(),
    String(description || '').trim(),
    finalDate,
    req.user.id,
    now
  );

  const created = db
    .prepare(`
      SELECT b.*, u.user_code AS customer_code, u.name AS customer_name, u.customer_type, u.phone AS customer_phone
      FROM bills b JOIN users u ON u.id = b.customer_id
      WHERE b.id = ?
    `)
    .get(id);

  const formattedBill = attachBillItems([created])[0];
  const whatsappUpdate = await notifyCustomerBillWhatsApp(customer, formattedBill);

  broadcastSync('bills', 'created', { id, customerId: customer.id });
  res.status(201).json({ bill: formattedBill, whatsappUpdate });
});

// POST /api/bills/auto-bill (Owner only) - Digital itemized billing & saving
router.post('/auto-bill', requireRole('owner'), async (req, res) => {
  const {
    customerId,
    userCode,
    items,
    paymentMode = 'credit',
    paidAmount = 0,
    personWhoTook,
    description,
    billDate,
  } = req.body || {};

  const customer = resolveCustomer(customerId, userCode);
  if (!customer) {
    return res.status(404).json({ error: 'Customer User ID not found' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'At least one billing item is required' });
  }

  let computedTotal = 0;
  const preparedItems = items.map((it) => {
    const qty = Number(it.quantity ?? 1);
    const weightKg = Number(it.weightKg ?? 0);
    const unitPrice = Number(it.unitPrice ?? 0);
    const perKgPrice = Number(it.perKgPrice ?? 0);

    let lineTotal = Number(it.lineTotal);
    if (!Number.isFinite(lineTotal) || lineTotal < 0) {
      if (perKgPrice > 0 && weightKg > 0) {
        lineTotal = Number((weightKg * qty * perKgPrice + unitPrice * qty).toFixed(2));
      } else {
        lineTotal = Number((qty * unitPrice).toFixed(2));
      }
    }
    computedTotal += lineTotal;

    return {
      id: makeId('BI'),
      productId: it.productId || null,
      productName: String(it.productName || 'Hardware Item').trim(),
      categoryName: String(it.categoryName || '').trim(),
      variantLabel: String(it.variantLabel || '').trim(),
      weightKg,
      quantity: qty,
      unitPrice,
      perKgPrice,
      lineTotal: Number(lineTotal.toFixed(2)),
      pricingNote: String(it.pricingNote || '').trim(),
    };
  });

  computedTotal = Number(computedTotal.toFixed(2));
  if (computedTotal <= 0) {
    return res.status(400).json({ error: 'Bill total must be greater than zero' });
  }

  let finalPaid = 0;
  let finalMode = ['credit', 'cash', 'upi', 'partial'].includes(paymentMode) ? paymentMode : 'credit';
  if (finalMode === 'cash' || finalMode === 'upi') {
    finalPaid = computedTotal;
  } else if (finalMode === 'partial') {
    finalPaid = Math.min(computedTotal, Math.max(0, Number(paidAmount || 0)));
  } else {
    finalPaid = 0;
  }
  const creditAdded = Number((computedTotal - finalPaid).toFixed(2));

  const billId = makeId('BILL');
  const billNumber = generateNextBillNumber();
  const now = new Date().toISOString();
  const finalDate = billDate ? String(billDate) : now;

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO bills (id, bill_number, customer_id, bill_type, total_amount, paid_amount, credit_added, payment_mode, person_who_took, description, bill_date, created_by, created_at)
      VALUES (?, ?, ?, 'auto_bill', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      billId,
      billNumber,
      customer.id,
      computedTotal,
      finalPaid,
      creditAdded,
      finalMode,
      String(personWhoTook || customer.name).trim(),
      String(description || '').trim(),
      finalDate,
      req.user.id,
      now
    );

    const insertItem = db.prepare(`
      INSERT INTO bill_items (id, bill_id, product_id, product_name, category_name, variant_label, weight_kg, quantity, unit_price, per_kg_price, line_total, pricing_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of preparedItems) {
      insertItem.run(
        item.id,
        billId,
        item.productId,
        item.productName,
        item.categoryName,
        item.variantLabel,
        item.weightKg,
        item.quantity,
        item.unitPrice,
        item.perKgPrice,
        item.lineTotal,
        item.pricingNote
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const created = db
    .prepare(`
      SELECT b.*, u.user_code AS customer_code, u.name AS customer_name, u.customer_type, u.phone AS customer_phone
      FROM bills b JOIN users u ON u.id = b.customer_id
      WHERE b.id = ?
    `)
    .get(billId);

  const formattedBill = attachBillItems([created])[0];
  const whatsappUpdate = await notifyCustomerBillWhatsApp(customer, formattedBill);

  broadcastSync('bills', 'created', { id: billId, customerId: customer.id });
  res.status(201).json({ bill: formattedBill, whatsappUpdate });
});

// POST /api/bills/payment (Owner only) - Settle/reduce customer credit balance
router.post('/payment', requireRole('owner'), async (req, res) => {
  const { customerId, userCode, amount, paymentMode = 'cash', personWhoTook, description, billDate } = req.body || {};
  const customer = resolveCustomer(customerId, userCode);
  if (!customer) {
    return res.status(404).json({ error: 'Customer User ID not found' });
  }
  const paid = Number(amount);
  if (!Number.isFinite(paid) || paid <= 0) {
    return res.status(400).json({ error: 'Valid payment amount (> 0) is required' });
  }

  const id = makeId('BILL');
  const billNumber = generateNextBillNumber();
  const now = new Date().toISOString();
  const mode = ['cash', 'upi'].includes(paymentMode) ? paymentMode : 'cash';

  db.prepare(`
    INSERT INTO bills (id, bill_number, customer_id, bill_type, total_amount, paid_amount, credit_added, payment_mode, person_who_took, description, bill_date, created_by, created_at)
    VALUES (?, ?, ?, 'payment', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    billNumber,
    customer.id,
    paid,
    paid,
    -paid,
    mode,
    String(personWhoTook || customer.name).trim(),
    String(description || 'Credit balance payment received').trim(),
    billDate ? String(billDate) : now,
    req.user.id,
    now
  );

  const created = db
    .prepare(`
      SELECT b.*, u.user_code AS customer_code, u.name AS customer_name, u.customer_type, u.phone AS customer_phone
      FROM bills b JOIN users u ON u.id = b.customer_id
      WHERE b.id = ?
    `)
    .get(id);

  const formattedBill = attachBillItems([created])[0];
  const whatsappUpdate = await notifyCustomerBillWhatsApp(customer, formattedBill);

  broadcastSync('bills', 'payment_recorded', { id, customerId: customer.id });
  res.status(201).json({ bill: formattedBill, whatsappUpdate });
});

// DELETE /api/bills/:id (Owner only)
router.delete('/:id', requireRole('owner'), (req, res) => {
  const existing = db.prepare('SELECT id, customer_id FROM bills WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Bill not found' });
  db.prepare('DELETE FROM bills WHERE id = ?').run(existing.id);
  broadcastSync('bills', 'deleted', { id: existing.id, customerId: existing.customer_id });
  res.json({ deleted: true });
});

module.exports = router;
