require('dotenv').config();
const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');

const { initDb, queryOne, useRemoteTurso } = require('./db');
const { initSyncHub } = require('./services/syncHub');
const { asyncHandler, authenticate, requireRole } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const catalogRoutes = require('./routes/catalog');
const billRoutes = require('./routes/bills');
const requestRoutes = require('./routes/requests');
const staffRoutes = require('./routes/staff');
const announcementRoutes = require('./routes/announcements');
const supplierRoutes = require('./routes/suppliers');

const app = express();
const PORT = Number(process.env.PORT || 4000);
const UPLOADS_DIR = process.env.SVR_UPLOADS_DIR || path.join(__dirname, '..', 'uploads');

app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '15mb' }));

// Serve uploaded images from Cloud/SQLite DB first (persists across free cloud restarts), fallback to disk
app.get('/uploads/:filename', asyncHandler(async (req, res, next) => {
  const filename = path.basename(req.params.filename || '');
  if (!filename) return res.status(404).end();

  const row = await queryOne('SELECT mime_type, data_base64 FROM uploaded_files WHERE filename = ?', [filename]);
  if (row) {
    const buf = Buffer.from(row.data_base64, 'base64');
    res.setHeader('Content-Type', row.mime_type || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(buf);
  }

  const diskPath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(diskPath)) {
    return res.sendFile(diskPath);
  }
  return res.status(404).json({ error: 'Image not found' });
}));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'SVR Hardware & Plastic Ropes Sync API',
    databaseMode: useRemoteTurso ? 'turso_cloud' : 'local_sqlite',
    timestamp: new Date().toISOString(),
  });
});

function getLanUrls() {
  const ifaces = os.networkInterfaces();
  const urls = [];
  for (const list of Object.values(ifaces)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${PORT}`);
      }
    }
  }
  return urls;
}

app.get('/api/network-info', authenticate, requireRole('owner'), (_req, res) => {
  res.json({
    port: PORT,
    localUrl: `http://localhost:${PORT}`,
    lanUrls: getLanUrls(),
    whatsappProvider: process.env.WHATSAPP_PROVIDER || 'owner_relay',
    databaseMode: useRemoteTurso ? 'turso_cloud' : 'local_sqlite',
  });
});

// Owner overview stats (strictly Owner only)
app.get('/api/owner/dashboard', authenticate, requireRole('owner'), asyncHandler(async (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const [
    totalCustomersRow,
    totalStaffRow,
    totalProductsRow,
    totalCreditRow,
    todaySalesRow,
    pendingOrdersRow,
    pendingShopRow,
    pendingOtpsRow,
    supplierPayableRow,
    lastUpdatedRow,
  ] = await Promise.all([
    queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'customer' AND is_active = 1"),
    queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'staff' AND is_active = 1"),
    queryOne('SELECT COUNT(*) AS c FROM products'),
    queryOne('SELECT COALESCE(SUM(credit_added), 0) AS bal FROM bills'),
    queryOne(
      "SELECT COALESCE(SUM(total_amount), 0) AS amt, COUNT(*) AS cnt FROM bills WHERE bill_type != 'payment' AND substr(bill_date, 1, 10) = ?",
      [today]
    ),
    queryOne("SELECT COUNT(*) AS c FROM product_requests WHERE status IN ('ordered', 'arriving')"),
    queryOne("SELECT COUNT(*) AS c FROM staff_shop_requests WHERE status = 'pending'"),
    queryOne('SELECT COUNT(*) AS c FROM otp_requests WHERE verified = 0'),
    queryOne(
      'SELECT COALESCE(SUM(CASE WHEN bill_amount > paid_amount THEN bill_amount - paid_amount ELSE 0 END), 0) AS payable, COALESCE(SUM(CASE WHEN bill_amount > paid_amount THEN 1 ELSE 0 END), 0) AS cnt FROM supplier_bills'
    ),
    queryOne("SELECT value FROM shop_settings WHERE key = 'last_updated_at'"),
  ]);

  res.json({
    totalCustomers: Number(totalCustomersRow?.c || 0),
    totalStaff: Number(totalStaffRow?.c || 0),
    totalProducts: Number(totalProductsRow?.c || 0),
    totalOutstandingCredit: Number(totalCreditRow?.bal || 0),
    todayBilledAmount: Number(todaySalesRow?.amt || 0),
    todayBillsCount: Number(todaySalesRow?.cnt || 0),
    pendingCustomerOrders: Number(pendingOrdersRow?.c || 0),
    pendingStaffShopRequests: Number(pendingShopRow?.c || 0),
    pendingOtpRequests: Number(pendingOtpsRow?.c || 0),
    totalSupplierPayable: Number(supplierPayableRow?.payable || 0),
    pendingSupplierBillsCount: Number(supplierPayableRow?.cnt || 0),
    lastUpdatedAt: lastUpdatedRow?.value || today,
    lanUrls: getLanUrls(),
  });
}));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/suppliers', supplierRoutes);

// Android Mobile App APK Download
function handleApkDownload(_req, res) {
  const apkPath = path.resolve(__dirname, '..', '..', 'SVR-Hardware-Mobile.apk');
  if (!fs.existsSync(apkPath)) {
    return res.status(404).json({ error: 'Android APK file is not built yet' });
  }
  const stat = fs.statSync(apkPath);
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="SVR-Hardware-Mobile.apk"');
  res.setHeader('Content-Length', String(stat.size));
  fs.createReadStream(apkPath).pipe(res);
}
app.get('/download/svr-hardware-app.apk', handleApkDownload);
app.get('/api/app/download', handleApkDownload);

// Serve built React Website in unified mode
const webDistPath = path.join(__dirname, '..', '..', 'web', 'dist');
if (fs.existsSync(webDistPath)) {
  app.use(express.static(webDistPath));
  app.get(/^\/(?!api|uploads|ws|download).*/, (_req, res) => {
    res.sendFile('index.html', { root: webDistPath });
  });
}

// Express error handler
app.use((err, _req, res, _next) => {
  console.error('API Error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

async function startServer() {
  await initDb();
  const server = http.createServer(app);
  initSyncHub(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n=============================================================`);
    console.log(`  Sri Venkata Ramana Hardware & Plastic Ropes - Sync Server`);
    console.log(`  Database Mode   : ${useRemoteTurso ? 'Turso Cloud SQLite' : 'Local SQLite'}`);
    console.log(`=============================================================`);
    console.log(`  Local Web & API : http://localhost:${PORT}`);
    for (const u of getLanUrls()) {
      console.log(`  Mobile/LAN Sync : ${u}`);
    }
    console.log(`  WebSocket Sync  : ws://localhost:${PORT}/ws`);
    console.log(`=============================================================\n`);
  });
}

startServer().catch((err) => {
  console.error('Failed to initialize server:', err);
  process.exit(1);
});
