const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { WebSocket } = require('ws');

const TEST_PORT = 4099;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const TEST_DB = path.join(__dirname, 'data', 'test_e2e.sqlite');

for (const suffix of ['', '-wal', '-shm']) {
  if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
}

async function req(method, urlPath, body, token) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(body instanceof FormData) && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function waitForHealth() {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`${BASE_URL}/api/health`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server failed to start within timeout');
}

async function runTests() {
  const proc = spawn(process.execPath, ['--no-warnings', 'src/index.js'], {
    cwd: __dirname,
    env: {
      ...process.env,
      PORT: String(TEST_PORT),
      SVR_DB_PATH: TEST_DB,
      NODE_ENV: 'development',
      OTP_DEV_PREVIEW: 'true',
      WHATSAPP_PROVIDER: 'owner_relay',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForHealth();
    console.log('✓ Server booted & /api/health OK');

    // 1. Public Catalog & APK Download route
    const pub = await req('GET', '/api/catalog/public');
    assert.equal(pub.status, 200);
    assert.equal(pub.data.settings.access_mode, 'owner_only');
    assert.ok(pub.data.categories.length >= 5);
    assert.ok(pub.data.products.some((p) => p.nameEn.includes('Shade Net')));
    assert.ok(pub.data.products.some((p) => p.nameEn.includes('Fevicol Marine')));

    const apkCheck = await fetch(`${BASE_URL}/download/svr-hardware-app.apk`);
    assert.equal(apkCheck.status, 200);
    console.log('✓ Landing catalog & Android APK download endpoint verified');

    // 2. Verify demo accounts are removed
    const oldDemoOwner = await req('POST', '/api/auth/login', { userCode: 'OWNER', password: 'owner123' });
    assert.equal(oldDemoOwner.status, 401);
    const oldDemoCust = await req('POST', '/api/auth/login', { userCode: 'SVR-C001', password: 'cust123' });
    assert.equal(oldDemoCust.status, 401);
    console.log('✓ Confirmed all demo accounts removed');

    // 3. Real Owner Login (VRRLMJ / Junnu#2006)
    const ownerLogin = await req('POST', '/api/auth/login', { userCode: 'VRRLMJ', password: 'Junnu#2006' });
    assert.equal(ownerLogin.status, 200);
    const ownerToken = ownerLogin.data.token;
    assert.equal(ownerLogin.data.user.role, 'owner');

    // Create a customer & staff account
    const newCustRes = await req(
      'POST',
      '/api/users',
      {
        name: 'Venkatesh Carpentry',
        role: 'customer',
        customerType: 'Carpenter',
        phone: '9876543210',
        address: 'Subhash Nagar',
      },
      ownerToken
    );
    assert.equal(newCustRes.status, 201);
    const genCreds = newCustRes.data.generatedCredentials;

    const newStaffRes = await req(
      'POST',
      '/api/users',
      {
        name: 'Raju Staff',
        role: 'staff',
        phone: '9876543211',
      },
      ownerToken
    );
    assert.equal(newStaffRes.status, 201);
    const staffCreds = newStaffRes.data.generatedCredentials;

    // 4. Verify Owner-Only Mode blocks customer & staff login while active
    const blockedCust = await req('POST', '/api/auth/login', {
      userCode: genCreds.userCode,
      password: genCreds.password,
    });
    assert.equal(blockedCust.status, 403);
    const blockedStaff = await req('POST', '/api/auth/login', {
      userCode: staffCreds.userCode,
      password: staffCreds.password,
    });
    assert.equal(blockedStaff.status, 403);
    console.log('✓ Verified Owner-Only access gate blocks non-owner logins');

    // Owner unlocks member access to test multi-role + WhatsApp workflows
    const unlock = await req(
      'PATCH',
      '/api/catalog/settings',
      { access_mode: 'all_members' },
      ownerToken
    );
    assert.equal(unlock.status, 200);
    assert.equal(unlock.data.settings.access_mode, 'all_members');

    // 5. WhatsApp OTP password reset
    const otpReq = await req('POST', '/api/auth/otp/request', {
      userCode: genCreds.userCode,
      phone: '9876543210',
    });
    assert.equal(otpReq.status, 200);
    assert.ok(otpReq.data.devOtpPreview);

    const resetRes = await req('POST', '/api/auth/otp/verify-reset', {
      userCode: genCreds.userCode,
      otp: otpReq.data.devOtpPreview,
      newPassword: 'myNewSecret99',
    });
    assert.equal(resetRes.status, 200);
    const custToken = resetRes.data.token;

    // 6. Staff strict isolation
    const staffLogin = await req('POST', '/api/auth/login', {
      userCode: staffCreds.userCode,
      password: staffCreds.password,
    });
    assert.equal(staffLogin.status, 200);
    const staffToken = staffLogin.data.token;
    assert.equal((await req('GET', '/api/bills', undefined, staffToken)).status, 403);
    const staffCatalog = await req('GET', '/api/catalog/public', undefined, staffToken);
    assert.equal(staffCatalog.data.products[0].basePrice, null);
    console.log('✓ Staff isolation & WhatsApp OTP reset verified');

    // 7. Auto-billing & Daily credit return WhatsApp update links
    const autoBill = await req(
      'POST',
      '/api/bills/auto-bill',
      {
        userCode: genCreds.userCode,
        items: [
          {
            productName: 'Shade Net (UV Agro Green)',
            categoryName: 'Farming',
            variantLabel: '75% Shade',
            weightKg: 10,
            quantity: 2,
            perKgPrice: 225,
          },
        ],
        paymentMode: 'partial',
        paidAmount: 1000,
        personWhoTook: 'Venkatesh',
        description: 'Shade net 2 rolls',
      },
      ownerToken
    );
    assert.equal(autoBill.status, 201);
    assert.ok(autoBill.data.whatsappUpdate.whatsappUrl.includes('wa.me/919876543210'));

    // 8. DB-backed image upload + Order Request + Staff Update -> WhatsApp notification + WebSocket sync
    const tinyPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const form = new FormData();
    form.append('images', new Blob([tinyPng], { type: 'image/png' }), 'sample.png');
    const upRes = await req('POST', '/api/requests/upload', form, custToken);
    assert.equal(upRes.status, 200);
    assert.equal(upRes.data.urls.length, 1);
    const imgResp = await fetch(`${BASE_URL}${upRes.data.urls[0]}`);
    assert.equal(imgResp.status, 200);

    const reqCreate = await req(
      'POST',
      '/api/requests',
      {
        categoryName: 'Custom Hinges',
        productName: 'Brass Door Hinges',
        quantity: '10 Pairs',
        imageUrls: upRes.data.urls,
      },
      custToken
    );
    assert.equal(reqCreate.status, 201);

    const custWs = new WebSocket(`ws://127.0.0.1:${TEST_PORT}/ws?token=${encodeURIComponent(custToken)}`);
    await new Promise((res) => custWs.on('open', res));
    const wsEvents = [];
    custWs.on('message', (m) => wsEvents.push(JSON.parse(String(m))));

    const stUpd = await req(
      'PATCH',
      `/api/requests/${reqCreate.data.request.id}/status`,
      {
        status: 'dispatched',
        expectedArrivalDate: '2026-12-22',
        transportDetails: 'Auto AP-05-TT-1234',
      },
      staffToken
    );
    assert.equal(stUpd.status, 200);
    assert.ok(stUpd.data.whatsappUpdate.whatsappUrl.includes('wa.me/919876543210'));
    await new Promise((r) => setTimeout(r, 150));
    assert.ok(wsEvents.some((e) => e.resource === 'orders'));
    custWs.close();

    // 9. Announcement WhatsApp updates
    const ann = await req(
      'POST',
      '/api/announcements',
      {
        titleEn: 'Special Notice',
        messageEn: 'Goods arrived in shop',
        audienceType: 'specific_users',
        targetUserCodes: [genCreds.userCode],
      },
      ownerToken
    );
    assert.equal(ann.status, 201);
    assert.ok(ann.data.whatsappUpdates[0].whatsappUrl.includes('wa.me/919876543210'));
    console.log('✓ WhatsApp updates on bills, orders, and announcements verified');

    console.log('\nALL PRODUCTION E2E TESTS PASSED SUCCESSFULLY!');
  } finally {
    proc.kill();
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(TEST_DB + suffix)) {
        try {
          fs.unlinkSync(TEST_DB + suffix);
        } catch {
          // ignore
        }
      }
    }
  }
}

runTests().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
