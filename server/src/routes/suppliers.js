const express = require('express');
const { queryAll, queryOne, runSql, batchSql } = require('../db');
const { asyncHandler, authenticate, requireRole } = require('../middleware/auth');
const { makeId } = require('../utils/security');
const { broadcastSync } = require('../services/syncHub');

const router = express.Router();

// Strictly Owner / Admin only — wholesale bills & credit payable must never be visible to staff or customers
router.use(authenticate, requireRole('owner'));

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function formatBillRow(b, payments = []) {
  const billAmount = round2(b.bill_amount);
  const paidAmount = round2(b.paid_amount);
  const balanceDue = Math.max(0, round2(billAmount - paidAmount));
  const status = balanceDue <= 0 ? 'settled' : paidAmount > 0 ? 'partial' : 'pending';
  return {
    id: b.id,
    billNo: b.bill_no,
    shopName: b.shop_name,
    place: b.place,
    billAmount,
    paidAmount,
    balanceDue,
    status,
    billDate: b.bill_date,
    notes: b.notes || '',
    createdAt: b.created_at,
    updatedAt: b.updated_at,
    payments: payments.map((p) => ({
      id: p.id,
      amount: round2(p.amount),
      paymentDate: p.payment_date,
      paymentMode: p.payment_mode,
      collectedBy: p.collected_by || '',
      notes: p.notes || '',
      createdAt: p.created_at,
    })),
  };
}

// GET /api/suppliers/bills
router.get('/bills', asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const shopFilter = String(req.query.shopName || '').trim().toLowerCase();
  const statusFilter = String(req.query.status || 'all').toLowerCase();

  const [allBills, allPayments] = await Promise.all([
    queryAll('SELECT * FROM supplier_bills ORDER BY bill_date DESC, created_at DESC'),
    queryAll('SELECT * FROM supplier_payments ORDER BY payment_date DESC, created_at DESC'),
  ]);

  const payMap = new Map();
  for (const p of allPayments) {
    if (!payMap.has(p.supplier_bill_id)) payMap.set(p.supplier_bill_id, []);
    payMap.get(p.supplier_bill_id).push(p);
  }

  let totalBilledAmount = 0;
  let totalPaidAmount = 0;
  let totalBalancePayable = 0;
  let pendingBillsCount = 0;
  const shopGroupMap = new Map();

  const enrichedAll = allBills.map((b) => {
    const formatted = formatBillRow(b, payMap.get(b.id) || []);
    totalBilledAmount = round2(totalBilledAmount + formatted.billAmount);
    totalPaidAmount = round2(totalPaidAmount + formatted.paidAmount);
    totalBalancePayable = round2(totalBalancePayable + formatted.balanceDue);
    if (formatted.balanceDue > 0) pendingBillsCount += 1;

    const shopKey = `${formatted.shopName.trim().toLowerCase()}||${formatted.place.trim().toLowerCase()}`;
    if (!shopGroupMap.has(shopKey)) {
      shopGroupMap.set(shopKey, {
        shopName: formatted.shopName,
        place: formatted.place,
        billsCount: 0,
        pendingBillsCount: 0,
        totalBilled: 0,
        totalPaid: 0,
        balanceDue: 0,
      });
    }
    const g = shopGroupMap.get(shopKey);
    g.billsCount += 1;
    if (formatted.balanceDue > 0) g.pendingBillsCount += 1;
    g.totalBilled = round2(g.totalBilled + formatted.billAmount);
    g.totalPaid = round2(g.totalPaid + formatted.paidAmount);
    g.balanceDue = round2(g.balanceDue + formatted.balanceDue);
    return formatted;
  });

  const filtered = enrichedAll.filter((b) => {
    if (shopFilter && b.shopName.trim().toLowerCase() !== shopFilter) return false;
    if (statusFilter === 'pending' && b.balanceDue <= 0) return false;
    if (statusFilter === 'settled' && b.balanceDue > 0) return false;
    if (!q) return true;
    return (
      b.billNo.toLowerCase().includes(q) ||
      b.shopName.toLowerCase().includes(q) ||
      b.place.toLowerCase().includes(q) ||
      b.notes.toLowerCase().includes(q)
    );
  });

  const byShop = Array.from(shopGroupMap.values()).sort(
    (a, b) => b.balanceDue - a.balanceDue || a.shopName.localeCompare(b.shopName)
  );

  res.json({
    bills: filtered,
    summary: {
      totalBillsCount: enrichedAll.length,
      pendingBillsCount,
      totalBilledAmount,
      totalPaidAmount,
      totalBalancePayable,
    },
    byShop,
  });
}));

// POST /api/suppliers/bills
router.post('/bills', asyncHandler(async (req, res) => {
  const {
    billNo,
    shopName,
    place,
    billAmount,
    billDate,
    initialPaidAmount = 0,
    paymentMode = 'cash',
    collectedBy = '',
    notes = '',
  } = req.body || {};

  if (!billNo || !String(billNo).trim()) {
    return res.status(400).json({ error: 'Bill No is required' });
  }
  if (!shopName || !String(shopName).trim()) {
    return res.status(400).json({ error: 'Shop Name is required' });
  }
  if (!place || !String(place).trim()) {
    return res.status(400).json({ error: 'Place is required' });
  }

  const amt = round2(billAmount);
  if (!amt || amt <= 0) {
    return res.status(400).json({ error: 'Bill Amount must be greater than zero' });
  }

  const initPaid = round2(initialPaidAmount);
  if (initPaid < 0 || initPaid > amt) {
    return res.status(400).json({ error: 'Initial paid amount cannot be negative or exceed bill amount' });
  }

  const dateStr = billDate && String(billDate).trim()
    ? String(billDate).trim().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const safeMode = ['cash', 'upi', 'bank', 'cheque'].includes(paymentMode) ? paymentMode : 'cash';
  const now = new Date().toISOString();
  const billId = makeId('SUP-BILL');

  const stmts = [
    {
      sql: `INSERT INTO supplier_bills
        (id, bill_no, shop_name, place, bill_amount, paid_amount, bill_date, notes, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        billId,
        String(billNo).trim(),
        String(shopName).trim(),
        String(place).trim(),
        amt,
        initPaid,
        dateStr,
        String(notes || '').trim(),
        req.user.id,
        now,
        now,
      ],
    },
  ];

  if (initPaid > 0) {
    stmts.push({
      sql: `INSERT INTO supplier_payments
        (id, supplier_bill_id, amount, payment_date, payment_mode, collected_by, notes, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        makeId('SUP-PAY'),
        billId,
        initPaid,
        dateStr,
        safeMode,
        String(collectedBy || '').trim(),
        'Initial payment at purchase',
        req.user.id,
        now,
      ],
    });
  }

  await batchSql(stmts);
  const created = await queryOne('SELECT * FROM supplier_bills WHERE id = ?', [billId]);
  const payments = await queryAll(
    'SELECT * FROM supplier_payments WHERE supplier_bill_id = ? ORDER BY payment_date DESC, created_at DESC',
    [billId]
  );

  broadcastSync('suppliers', 'bill_created', { id: billId });
  res.status(201).json({ bill: formatBillRow(created, payments) });
}));

// POST /api/suppliers/bills/:id/pay
router.post('/bills/:id/pay', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const bill = await queryOne('SELECT * FROM supplier_bills WHERE id = ?', [id]);
  if (!bill) {
    return res.status(404).json({ error: 'Supplier bill not found' });
  }

  const { amount, paymentDate, paymentMode = 'cash', collectedBy = '', notes = '' } = req.body || {};
  const payAmt = round2(amount);
  const remaining = Math.max(0, round2(bill.bill_amount - bill.paid_amount));

  if (!payAmt || payAmt <= 0) {
    return res.status(400).json({ error: 'Payment amount must be greater than zero' });
  }
  if (payAmt > remaining + 0.01) {
    return res.status(400).json({
      error: `Payment exceeds remaining balance (₹${remaining.toFixed(2)})`,
    });
  }

  const safePayAmt = Math.min(payAmt, remaining);
  const newPaidTotal = round2(Number(bill.paid_amount) + safePayAmt);
  const safeMode = ['cash', 'upi', 'bank', 'cheque'].includes(paymentMode) ? paymentMode : 'cash';
  const dateStr = paymentDate && String(paymentDate).trim()
    ? String(paymentDate).trim().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();

  await batchSql([
    {
      sql: `INSERT INTO supplier_payments
        (id, supplier_bill_id, amount, payment_date, payment_mode, collected_by, notes, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        makeId('SUP-PAY'),
        id,
        safePayAmt,
        dateStr,
        safeMode,
        String(collectedBy || '').trim(),
        String(notes || '').trim(),
        req.user.id,
        now,
      ],
    },
    {
      sql: 'UPDATE supplier_bills SET paid_amount = ?, updated_at = ? WHERE id = ?',
      args: [newPaidTotal, now, id],
    },
  ]);

  const updated = await queryOne('SELECT * FROM supplier_bills WHERE id = ?', [id]);
  const payments = await queryAll(
    'SELECT * FROM supplier_payments WHERE supplier_bill_id = ? ORDER BY payment_date DESC, created_at DESC',
    [id]
  );

  broadcastSync('suppliers', 'payment_recorded', { id });
  res.json({ bill: formatBillRow(updated, payments) });
}));

// PATCH /api/suppliers/bills/:id
router.patch('/bills/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM supplier_bills WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Supplier bill not found' });

  const b = req.body || {};
  const nextAmount = b.billAmount !== undefined ? round2(b.billAmount) : round2(existing.bill_amount);
  if (nextAmount < round2(existing.paid_amount)) {
    return res.status(400).json({
      error: `Bill amount cannot be less than already paid ₹${round2(existing.paid_amount).toFixed(2)}`,
    });
  }

  const now = new Date().toISOString();
  await runSql(
    `UPDATE supplier_bills SET
      bill_no = ?, shop_name = ?, place = ?, bill_amount = ?, bill_date = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      b.billNo !== undefined ? String(b.billNo).trim() : existing.bill_no,
      b.shopName !== undefined ? String(b.shopName).trim() : existing.shop_name,
      b.place !== undefined ? String(b.place).trim() : existing.place,
      nextAmount,
      b.billDate !== undefined ? String(b.billDate).trim().slice(0, 10) : existing.bill_date,
      b.notes !== undefined ? String(b.notes).trim() : existing.notes,
      now,
      id,
    ]
  );

  const updated = await queryOne('SELECT * FROM supplier_bills WHERE id = ?', [id]);
  const payments = await queryAll(
    'SELECT * FROM supplier_payments WHERE supplier_bill_id = ? ORDER BY payment_date DESC, created_at DESC',
    [id]
  );

  broadcastSync('suppliers', 'bill_updated', { id });
  res.json({ bill: formatBillRow(updated, payments) });
}));

// DELETE /api/suppliers/bills/:id
router.delete('/bills/:id', asyncHandler(async (req, res) => {
  const { id } = req.params;
  await runSql('DELETE FROM supplier_bills WHERE id = ?', [id]);
  broadcastSync('suppliers', 'bill_deleted', { id });
  res.json({ deleted: true });
}));

module.exports = router;
