const express = require('express');
const { queryAll, queryOne, runSql } = require('../db');
const { asyncHandler, authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { makeId } = require('../utils/security');
const { broadcastSync } = require('../services/syncHub');

const router = express.Router();

function formatCategory(row) {
  let fieldSchema = {};
  try {
    fieldSchema = JSON.parse(row.field_schema_json || '{}');
  } catch {
    fieldSchema = {};
  }
  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.name_en,
    nameTe: row.name_te,
    descriptionEn: row.description_en,
    descriptionTe: row.description_te,
    icon: row.icon,
    pricingMode: row.pricing_mode,
    fieldSchema,
    sortOrder: Number(row.sort_order || 0),
  };
}

function formatProduct(row, hidePricing = false) {
  let variants = [];
  let specs = {};
  try {
    variants = JSON.parse(row.variants_json || '[]');
  } catch {
    variants = [];
  }
  try {
    specs = JSON.parse(row.specs_json || '{}');
  } catch {
    specs = {};
  }

  const safeVariants = hidePricing
    ? variants.map((v) => ({ label: v.label, weightKg: v.weightKg, stock: v.stock }))
    : variants;

  return {
    id: row.id,
    categoryId: row.category_id,
    categoryNameEn: row.category_name_en || '',
    categoryNameTe: row.category_name_te || '',
    nameEn: row.name_en,
    nameTe: row.name_te,
    brand: row.brand,
    sku: row.sku,
    descriptionEn: row.description_en,
    descriptionTe: row.description_te,
    pricingMode: row.pricing_mode,
    unitLabel: row.unit_label,
    basePrice: hidePricing ? null : Number(row.base_price || 0),
    perKgPrice: hidePricing ? null : Number(row.per_kg_price || 0),
    defaultWeightKg: Number(row.default_weight_kg || 0),
    variants: safeVariants,
    specs,
    imageUrl: row.image_url,
    isFeatured: Boolean(row.is_featured),
    inStock: Boolean(row.in_stock),
    stockQty: Number(row.stock_qty || 0),
    updatedAt: row.updated_at,
  };
}

// GET /api/catalog/public - storefront showcase & catalog
router.get('/public', optionalAuth, asyncHandler(async (req, res) => {
  const hidePricing = req.user?.role === 'staff';
  const { categoryId, q, featured } = req.query;

  const [settingsRows, catRows] = await Promise.all([
    queryAll('SELECT key, value FROM shop_settings'),
    queryAll('SELECT * FROM categories ORDER BY sort_order ASC, name_en ASC'),
  ]);

  const settings = {};
  for (const r of settingsRows) settings[r.key] = r.value;
  const categories = catRows.map(formatCategory);

  let sql = `
    SELECT p.*, c.name_en AS category_name_en, c.name_te AS category_name_te
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE 1=1
  `;
  const params = [];

  if (categoryId && categoryId !== 'ALL') {
    sql += ' AND p.category_id = ?';
    params.push(String(categoryId));
  }
  if (featured === 'true') {
    sql += ' AND p.is_featured = 1';
  }
  if (q && String(q).trim()) {
    const pat = `%${String(q).trim().toLowerCase()}%`;
    sql += `
      AND (
        LOWER(p.name_en) LIKE ? OR
        LOWER(p.name_te) LIKE ? OR
        LOWER(p.brand) LIKE ? OR
        LOWER(p.sku) LIKE ? OR
        LOWER(p.description_en) LIKE ? OR
        LOWER(c.name_en) LIKE ? OR
        LOWER(c.name_te) LIKE ?
      )
    `;
    params.push(pat, pat, pat, pat, pat, pat, pat);
  }

  sql += ' ORDER BY p.is_featured DESC, p.created_at DESC';
  const prodRows = await queryAll(sql, params);
  const products = prodRows.map((p) => formatProduct(p, hidePricing));

  res.json({ settings, categories, products });
}));

// POST /api/catalog/categories (Owner only)
router.post('/categories', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { nameEn, nameTe, descriptionEn, descriptionTe, icon, pricingMode, fieldSchema } = req.body || {};
  if (!nameEn) {
    return res.status(400).json({ error: 'Category English name is required' });
  }
  const slug = String(nameEn)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const existing = await queryOne('SELECT id FROM categories WHERE slug = ?', [slug]);
  const finalSlug = existing ? `${slug}-${Date.now().toString(36).slice(-4)}` : slug;
  const id = makeId('CAT');
  const maxRow = await queryOne('SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories');
  const maxOrder = Number(maxRow?.m || 0);

  await runSql(
    `INSERT INTO categories (id, slug, name_en, name_te, description_en, description_te, icon, pricing_mode, field_schema_json, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      finalSlug,
      String(nameEn).trim(),
      String(nameTe || nameEn).trim(),
      String(descriptionEn || '').trim(),
      String(descriptionTe || '').trim(),
      String(icon || 'Package'),
      ['weight_kg', 'unit_and_kg', 'size_variants', 'unit'].includes(pricingMode) ? pricingMode : 'unit',
      JSON.stringify(fieldSchema || {}),
      maxOrder + 1,
      new Date().toISOString(),
    ]
  );

  const created = await queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  broadcastSync('catalog', 'category_created', { id });
  res.status(201).json({ category: formatCategory(created) });
}));

// PATCH /api/catalog/categories/:id (Owner only)
router.patch('/categories/:id', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Category not found' });

  const { nameEn, nameTe, descriptionEn, descriptionTe, icon, pricingMode, fieldSchema } = req.body || {};
  await runSql(
    `UPDATE categories SET
      name_en = ?, name_te = ?, description_en = ?, description_te = ?, icon = ?, pricing_mode = ?, field_schema_json = ?
     WHERE id = ?`,
    [
      nameEn !== undefined ? String(nameEn).trim() : existing.name_en,
      nameTe !== undefined ? String(nameTe).trim() : existing.name_te,
      descriptionEn !== undefined ? String(descriptionEn).trim() : existing.description_en,
      descriptionTe !== undefined ? String(descriptionTe).trim() : existing.description_te,
      icon !== undefined ? String(icon) : existing.icon,
      pricingMode && ['weight_kg', 'unit_and_kg', 'size_variants', 'unit'].includes(pricingMode)
        ? pricingMode
        : existing.pricing_mode,
      fieldSchema !== undefined ? JSON.stringify(fieldSchema) : existing.field_schema_json,
      id,
    ]
  );

  const updated = await queryOne('SELECT * FROM categories WHERE id = ?', [id]);
  broadcastSync('catalog', 'category_updated', { id });
  res.json({ category: formatCategory(updated) });
}));

// POST /api/catalog/products (Owner only)
router.post('/products', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const {
    categoryId,
    nameEn,
    nameTe,
    brand,
    sku,
    descriptionEn,
    descriptionTe,
    pricingMode,
    unitLabel,
    basePrice,
    perKgPrice,
    defaultWeightKg,
    variants,
    specs,
    imageUrl,
    isFeatured,
    inStock,
    stockQty,
  } = req.body || {};

  if (!categoryId || !nameEn) {
    return res.status(400).json({ error: 'Category and product name are required' });
  }
  const cat = await queryOne('SELECT * FROM categories WHERE id = ?', [categoryId]);
  if (!cat) return res.status(404).json({ error: 'Selected category not found' });

  const id = makeId('PRD');
  const now = new Date().toISOString();
  const mode = ['weight_kg', 'unit_and_kg', 'size_variants', 'unit'].includes(pricingMode)
    ? pricingMode
    : cat.pricing_mode;

  await runSql(
    `INSERT INTO products (
      id, category_id, name_en, name_te, brand, sku, description_en, description_te,
      pricing_mode, unit_label, base_price, per_kg_price, default_weight_kg,
      variants_json, specs_json, image_url, is_featured, in_stock, stock_qty, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      categoryId,
      String(nameEn).trim(),
      String(nameTe || nameEn).trim(),
      String(brand || '').trim(),
      String(sku || '').trim(),
      String(descriptionEn || '').trim(),
      String(descriptionTe || '').trim(),
      mode,
      String(unitLabel || 'Piece').trim(),
      Number(basePrice || 0),
      Number(perKgPrice || 0),
      Number(defaultWeightKg || 0),
      JSON.stringify(Array.isArray(variants) ? variants : []),
      JSON.stringify(specs && typeof specs === 'object' ? specs : {}),
      String(imageUrl || '').trim(),
      isFeatured ? 1 : 0,
      inStock === false ? 0 : 1,
      Number(stockQty || 0),
      now,
      now,
    ]
  );

  const created = await queryOne(
    `SELECT p.*, c.name_en AS category_name_en, c.name_te AS category_name_te
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE p.id = ?`,
    [id]
  );

  broadcastSync('catalog', 'product_created', { id });
  res.status(201).json({ product: formatProduct(created, false) });
}));

// PATCH /api/catalog/products/:id (Owner only)
router.patch('/products/:id', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM products WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Product not found' });

  const b = req.body || {};
  const now = new Date().toISOString();

  await runSql(
    `UPDATE products SET
      category_id = ?, name_en = ?, name_te = ?, brand = ?, sku = ?,
      description_en = ?, description_te = ?, pricing_mode = ?, unit_label = ?,
      base_price = ?, per_kg_price = ?, default_weight_kg = ?,
      variants_json = ?, specs_json = ?, image_url = ?, is_featured = ?,
      in_stock = ?, stock_qty = ?, updated_at = ?
     WHERE id = ?`,
    [
      b.categoryId !== undefined ? b.categoryId : existing.category_id,
      b.nameEn !== undefined ? String(b.nameEn).trim() : existing.name_en,
      b.nameTe !== undefined ? String(b.nameTe).trim() : existing.name_te,
      b.brand !== undefined ? String(b.brand).trim() : existing.brand,
      b.sku !== undefined ? String(b.sku).trim() : existing.sku,
      b.descriptionEn !== undefined ? String(b.descriptionEn).trim() : existing.description_en,
      b.descriptionTe !== undefined ? String(b.descriptionTe).trim() : existing.description_te,
      b.pricingMode && ['weight_kg', 'unit_and_kg', 'size_variants', 'unit'].includes(b.pricingMode)
        ? b.pricingMode
        : existing.pricing_mode,
      b.unitLabel !== undefined ? String(b.unitLabel).trim() : existing.unit_label,
      b.basePrice !== undefined ? Number(b.basePrice) : existing.base_price,
      b.perKgPrice !== undefined ? Number(b.perKgPrice) : existing.per_kg_price,
      b.defaultWeightKg !== undefined ? Number(b.defaultWeightKg) : existing.default_weight_kg,
      b.variants !== undefined ? JSON.stringify(b.variants) : existing.variants_json,
      b.specs !== undefined ? JSON.stringify(b.specs) : existing.specs_json,
      b.imageUrl !== undefined ? String(b.imageUrl).trim() : existing.image_url,
      b.isFeatured !== undefined ? (b.isFeatured ? 1 : 0) : existing.is_featured,
      b.inStock !== undefined ? (b.inStock ? 1 : 0) : existing.in_stock,
      b.stockQty !== undefined ? Number(b.stockQty) : existing.stock_qty,
      now,
      id,
    ]
  );

  const updated = await queryOne(
    `SELECT p.*, c.name_en AS category_name_en, c.name_te AS category_name_te
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE p.id = ?`,
    [id]
  );

  broadcastSync('catalog', 'product_updated', { id });
  res.json({ product: formatProduct(updated, false) });
}));

// DELETE /api/catalog/products/:id (Owner only)
router.delete('/products/:id', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  await runSql('DELETE FROM products WHERE id = ?', [id]);
  broadcastSync('catalog', 'product_deleted', { id });
  res.json({ deleted: true });
}));

// PATCH /api/catalog/settings (Owner only)
router.patch('/settings', authenticate, requireRole('owner'), asyncHandler(async (req, res) => {
  const updates = req.body || {};
  for (const [k, v] of Object.entries(updates)) {
    if (typeof v !== 'string') continue;
    if (k === 'access_mode' && !['owner_only', 'all_members'].includes(v)) continue;
    await runSql('INSERT OR REPLACE INTO shop_settings (key, value) VALUES (?, ?)', [k, v]);
  }
  const rows = await queryAll('SELECT key, value FROM shop_settings');
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  broadcastSync('catalog', 'settings_updated');
  res.json({ settings });
}));

module.exports = router;
