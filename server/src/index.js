require('dotenv').config();
const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');

require('./db'); // Initialize SQLite schema & seed data
const { initSyncHub } = require('./services/syncHub');
const { authenticate, requireRole } = require('./middleware/auth');
const { db } = require('./db');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const catalogRoutes = require('./routes/catalog');
const billRoutes = require('./routes/bills');
const requestRoutes = require('./routes/requests');
const staffRoutes = require('./routes/staff');
const announcementRoutes = require('./routes/announcements');

const app = express();
const PORT = Number(process.env.PORT || 4000);
const UPLOADS_DIR = process.env.SVR_UPLOADS_DIR || path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'SVR Hardware & Plastic Ropes Sync API', timestamp: new Date().toISOString() });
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
  });
});

// Owner overview stats (strictly Owner only)
app.get('/api/owner/dashboard', authenticate, requireRole('owner'), (_req, res) => {
  const totalCustomers = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'customer' AND is_active = 1").get().c;
  const totalStaff = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'staff' AND is_active = 1").get().c;
  const totalProducts = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
  const totalCreditRow = db.prepare('SELECT COALESCE(SUM(credit_added), 0) AS bal FROM bills').get();
  const today = new Date().toISOString().slice(0, 10);
  const todaySalesRow = db
    .prepare("SELECT COALESCE(SUM(total_amount), 0) AS amt, COUNT(*) AS cnt FROM bills WHERE bill_type != 'payment' AND substr(bill_date, 1, 10) = ?")
    .get(today);
  const pendingOrders = db
    .prepare("SELECT COUNT(*) AS c FROM product_requests WHERE status IN ('ordered', 'arriving')")
    .get().c;
  const pendingShopRequests = db
    .prepare("SELECT COUNT(*) AS c FROM staff_shop_requests WHERE status = 'pending'")
    .get().c;
  const pendingOtps = db
    .prepare('SELECT COUNT(*) AS c FROM otp_requests WHERE verified = 0')
    .get().c;

  res.json({
    totalCustomers,
    totalStaff,
    totalProducts,
    totalOutstandingCredit: Number(totalCreditRow?.bal || 0),
    todayBilledAmount: Number(todaySalesRow?.amt || 0),
    todayBillsCount: Number(todaySalesRow?.cnt || 0),
    pendingCustomerOrders: pendingOrders,
    pendingStaffShopRequests: pendingShopRequests,
    pendingOtpRequests: pendingOtps,
    lanUrls: getLanUrls(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/announcements', announcementRoutes);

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
    res.sendFile(path.join(webDistPath, 'index.html'));
  });
}

const server = http.createServer(app);
initSyncHub(server);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n=============================================================`);
  console.log(`  Sri Venkata Ramana Hardware & Plastic Ropes - Sync Server`);
  console.log(`=============================================================`);
  console.log(`  Local Web & API : http://localhost:${PORT}`);
  for (const u of getLanUrls()) {
    console.log(`  Mobile/LAN Sync : ${u}`);
  }
  console.log(`  WebSocket Sync  : ws://localhost:${PORT}/ws`);
  console.log(`=============================================================\n`);
});
