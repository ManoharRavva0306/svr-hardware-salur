const path = require('path');
const fs = require('fs');
const { createClient } = require('@libsql/client');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = process.env.SVR_DB_PATH || path.join(DATA_DIR, 'svr_hardware.sqlite');

const useRemoteTurso = Boolean(process.env.TURSO_DATABASE_URL);
if (!useRemoteTurso) {
  const dbDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
}

const client = createClient(
  useRemoteTurso
    ? {
        url: process.env.TURSO_DATABASE_URL,
        authToken: process.env.TURSO_AUTH_TOKEN,
      }
    : {
        url: `file:${DB_PATH.replace(/\\/g, '/')}`,
      }
);

async function queryAll(sql, args = []) {
  const res = await client.execute({ sql, args });
  return res.rows;
}

async function queryOne(sql, args = []) {
  const res = await client.execute({ sql, args });
  return res.rows[0] || null;
}

async function runSql(sql, args = []) {
  return client.execute({ sql, args });
}

async function batchSql(statements) {
  return client.batch(statements, 'write');
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    user_code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('owner', 'staff', 'customer')),
    customer_type TEXT DEFAULT '',
    phone TEXT NOT NULL,
    address TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    must_change_password INTEGER DEFAULT 1,
    is_active INTEGER DEFAULT 1,
    preferred_lang TEXT DEFAULT 'en',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)`,
  `CREATE INDEX IF NOT EXISTS idx_users_type ON users(customer_type)`,
  `CREATE INDEX IF NOT EXISTS idx_users_code ON users(user_code)`,
  `CREATE TABLE IF NOT EXISTS otp_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_code TEXT NOT NULL,
    phone TEXT NOT NULL,
    otp_hash TEXT NOT NULL,
    otp_preview TEXT DEFAULT '',
    purpose TEXT NOT NULL DEFAULT 'password_change',
    delivery_channel TEXT NOT NULL DEFAULT 'owner_relay',
    delivery_status TEXT NOT NULL DEFAULT 'pending',
    delivery_detail TEXT DEFAULT '',
    expires_at TEXT NOT NULL,
    attempts INTEGER DEFAULT 0,
    verified INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name_en TEXT NOT NULL,
    name_te TEXT NOT NULL,
    description_en TEXT DEFAULT '',
    description_te TEXT DEFAULT '',
    icon TEXT DEFAULT 'Package',
    pricing_mode TEXT NOT NULL DEFAULT 'unit' CHECK(pricing_mode IN ('weight_kg', 'unit_and_kg', 'size_variants', 'unit')),
    field_schema_json TEXT NOT NULL DEFAULT '{}',
    sort_order INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL,
    name_en TEXT NOT NULL,
    name_te TEXT NOT NULL,
    brand TEXT DEFAULT '',
    sku TEXT DEFAULT '',
    description_en TEXT DEFAULT '',
    description_te TEXT DEFAULT '',
    pricing_mode TEXT NOT NULL DEFAULT 'unit' CHECK(pricing_mode IN ('weight_kg', 'unit_and_kg', 'size_variants', 'unit')),
    unit_label TEXT DEFAULT 'Piece',
    base_price REAL DEFAULT 0,
    per_kg_price REAL DEFAULT 0,
    default_weight_kg REAL DEFAULT 0,
    variants_json TEXT NOT NULL DEFAULT '[]',
    specs_json TEXT NOT NULL DEFAULT '{}',
    image_url TEXT DEFAULT '',
    is_featured INTEGER DEFAULT 0,
    in_stock INTEGER DEFAULT 1,
    stock_qty REAL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category_id)`,
  `CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY,
    bill_number TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL,
    bill_type TEXT NOT NULL CHECK(bill_type IN ('auto_bill', 'manual_credit', 'payment')),
    total_amount REAL NOT NULL,
    paid_amount REAL DEFAULT 0,
    credit_added REAL NOT NULL,
    payment_mode TEXT NOT NULL DEFAULT 'credit' CHECK(payment_mode IN ('credit', 'cash', 'upi', 'partial')),
    person_who_took TEXT DEFAULT '',
    description TEXT DEFAULT '',
    bill_date TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_bills_customer ON bills(customer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(bill_date)`,
  `CREATE TABLE IF NOT EXISTS bill_items (
    id TEXT PRIMARY KEY,
    bill_id TEXT NOT NULL,
    product_id TEXT,
    product_name TEXT NOT NULL,
    category_name TEXT DEFAULT '',
    variant_label TEXT DEFAULT '',
    weight_kg REAL DEFAULT 0,
    quantity REAL DEFAULT 1,
    unit_price REAL DEFAULT 0,
    per_kg_price REAL DEFAULT 0,
    line_total REAL NOT NULL,
    pricing_note TEXT DEFAULT '',
    FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS product_requests (
    id TEXT PRIMARY KEY,
    request_code TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL,
    category_id TEXT,
    category_name TEXT NOT NULL,
    product_id TEXT,
    product_name TEXT NOT NULL,
    variant_or_spec TEXT DEFAULT '',
    quantity TEXT NOT NULL,
    needed_by_date TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    image_urls_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'ordered' CHECK(status IN ('ordered', 'arriving', 'received', 'dispatched')),
    expected_arrival_date TEXT DEFAULT '',
    transport_details TEXT DEFAULT '',
    updated_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_requests_customer ON product_requests(customer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_requests_status ON product_requests(status)`,
  `CREATE TABLE IF NOT EXISTS staff_shop_requests (
    id TEXT PRIMARY KEY,
    request_code TEXT UNIQUE NOT NULL,
    staff_id TEXT NOT NULL,
    category_name TEXT NOT NULL,
    product_name TEXT NOT NULL,
    quantity TEXT NOT NULL,
    urgency TEXT NOT NULL DEFAULT 'normal' CHECK(urgency IN ('normal', 'urgent')),
    notes TEXT DEFAULT '',
    image_url TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'acknowledged', 'ordered_for_shop', 'stocked')),
    owner_note TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (staff_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS staff_attendance (
    id TEXT PRIMARY KEY,
    staff_id TEXT NOT NULL,
    attendance_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('present', 'absent')),
    note TEXT DEFAULT '',
    marked_by TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(staff_id, attendance_date),
    FOREIGN KEY (staff_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    title_en TEXT NOT NULL,
    title_te TEXT DEFAULT '',
    message_en TEXT NOT NULL,
    message_te TEXT DEFAULT '',
    audience_type TEXT NOT NULL DEFAULT 'all' CHECK(audience_type IN ('all', 'customers', 'staff', 'specific_users')),
    priority TEXT NOT NULL DEFAULT 'normal' CHECK(priority IN ('normal', 'important')),
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS announcement_targets (
    announcement_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    PRIMARY KEY (announcement_id, user_id),
    FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS shop_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS uploaded_files (
    filename TEXT PRIMARY KEY,
    mime_type TEXT NOT NULL,
    data_base64 TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS supplier_bills (
    id TEXT PRIMARY KEY,
    bill_no TEXT NOT NULL,
    shop_name TEXT NOT NULL,
    place TEXT NOT NULL,
    bill_amount REAL NOT NULL,
    paid_amount REAL NOT NULL DEFAULT 0,
    bill_date TEXT NOT NULL,
    notes TEXT DEFAULT '',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_supplier_bills_shop ON supplier_bills(shop_name)`,
  `CREATE INDEX IF NOT EXISTS idx_supplier_bills_date ON supplier_bills(bill_date)`,
  `CREATE TABLE IF NOT EXISTS supplier_payments (
    id TEXT PRIMARY KEY,
    supplier_bill_id TEXT NOT NULL,
    amount REAL NOT NULL,
    payment_date TEXT NOT NULL,
    payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK(payment_mode IN ('cash', 'upi', 'bank', 'cheque')),
    collected_by TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (supplier_bill_id) REFERENCES supplier_bills(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_supplier_payments_bill ON supplier_payments(supplier_bill_id)`,
];

async function initSchema() {
  if (!useRemoteTurso) {
    await runSql('PRAGMA journal_mode = WAL');
  }
  await runSql('PRAGMA foreign_keys = ON');
  for (const stmt of SCHEMA_STATEMENTS) {
    await runSql(stmt);
  }
  try {
    await runSql("ALTER TABLE otp_requests ADD COLUMN approved_by TEXT DEFAULT ''");
  } catch {
    // Column already exists
  }
}

async function seedIfEmpty() {
  const countRow = await queryOne('SELECT COUNT(*) AS cnt FROM users');
  if (countRow && Number(countRow.cnt) > 0) return;

  const now = new Date().toISOString();
  const statements = [];

  const settings = {
    shop_name_en: 'Sri Venkata Ramana Hardware and Plastic Ropes',
    shop_name_te: 'శ్రీ వెంకటరమణ హార్డ్‌వేర్ & ప్లాస్టిక్ రోప్స్',
    tagline_en: 'Doors • Hardware • Plywood • Paints • PP Ropes • Shadenet • Linkmesh • Weldmesh • Cultivator Points',
    tagline_te: 'తలుపులు • హార్డ్‌వేర్ • ప్లైవుడ్ • పెయింట్స్ • ప్లాస్టిక్ తాళ్లు • షేడ్ నెట్ • లింక్‌మెష్ • వెల్డ్‌మెష్',
    phone: '+91 93811 54509',
    whatsapp_number: '919381154509',
    address_en: 'Opp to Shivaji Statue, Pedda Bazar, Salur - 535591',
    address_te: 'శివాజీ విగ్రహం ఎదురుగా, పెద్ద బజార్, సాలూరు - 535591',
    hours_en: 'Mon - Sat: 8:00 AM - 8:30 PM | Sun: 9:00 AM - 2:00 PM',
    hours_te: 'సోమ - శని: ఉదయం 8:00 - రాత్రి 8:30 | ఆది: ఉదయం 9:00 - మధ్యాహ్నం 2:00',
    promo_banner_en: 'Fresh factory stock of PP Ropes, Agro Shade Nets, Birla White, MYK Laticrete, Sheenlac, Doors & Linkmesh ready in store!',
    promo_banner_te: 'కొత్త స్టాక్ PP ప్లాస్టిక్ తాళ్లు, షేడ్ నెట్స్, బిర్లా వైట్, పెయింట్స్, డోర్స్ & లింక్‌మెష్ షాపులో సిద్ధంగా ఉన్నాయి!',
    access_mode: 'owner_only',
  };
  for (const [k, v] of Object.entries(settings)) {
    statements.push({
      sql: 'INSERT OR REPLACE INTO shop_settings (key, value) VALUES (?, ?)',
      args: [k, v],
    });
  }

  const ownerId = 'USR-OWNER1';
  statements.push({
    sql: `INSERT INTO users (id, user_code, name, role, customer_type, phone, address, notes, password_hash, must_change_password, is_active, preferred_lang, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'en', ?, ?)`,
    args: [
      ownerId,
      'VRRLMJ',
      'Sri Venkata Ramana (Owner)',
      'owner',
      'Owner',
      '9381154509',
      'Opp to Shivaji Statue, Pedda Bazar, Salur - 535591',
      'Primary Shop Owner Account',
      bcrypt.hashSync('Junnu#2006', 10),
      0,
      now,
      now,
    ],
  });

  const cats = [
    {
      id: 'CAT-ROPES',
      slug: 'plastic-ropes',
      name_en: 'PP & Plastic Ropes',
      name_te: 'ప్లాస్టిక్ & PP తాళ్లు',
      description_en: 'High-strength yellow, green, and blue PP/HDPE/Nylon coils priced by kg weight',
      description_te: 'వ్యవసాయ, ట్రాన్స్‌పోర్ట్ మరియు గృహ అవసరాలకు బలమైన PP/HDPE తాళ్లు',
      icon: 'Cable',
      pricing_mode: 'weight_kg',
      field_schema_json: JSON.stringify({ fields: ['weight_kg', 'quantity', 'per_kg_price', 'total'] }),
      sort_order: 1,
    },
    {
      id: 'CAT-FARMING',
      slug: 'farming',
      name_en: 'Farming, Shadenet & Mesh',
      name_te: 'ఫార్మింగ్, షేడ్ నెట్ & మెష్',
      description_en: 'Agro Shade Nets, Linkmesh, Weldmesh, Cultivator Points, Iron & PVC Gamela',
      description_te: 'షేడ్ నెట్స్, లింక్‌మెష్, వెల్డ్‌మెష్, కల్టివేటర్ పాయింట్స్, ఐరన్ & PVC గమేళా',
      icon: 'Sprout',
      pricing_mode: 'weight_kg',
      field_schema_json: JSON.stringify({ fields: ['weight_kg', 'quantity', 'per_kg_price', 'total'] }),
      sort_order: 2,
    },
    {
      id: 'CAT-CARPENTRY',
      slug: 'carpentry',
      name_en: 'Doors, Plywood & Carpentry',
      name_te: 'తలుపులు, ప్లైవుడ్ & కార్పెంటరీ',
      description_en: 'Flush doors, marine plywood, Fevicol Marine, Sheenlac polish, handles, hinges & locks',
      description_te: 'డోర్లు, ప్లైవుడ్, ఫెవికాల్ మెరైన్, షీన్‌లాక్ పాలిష్, తాళాలు & కీలు',
      icon: 'Hammer',
      pricing_mode: 'unit_and_kg',
      field_schema_json: JSON.stringify({ fields: ['quantity', 'unit_price', 'per_kg_price', 'weight_kg', 'total'] }),
      sort_order: 3,
    },
    {
      id: 'CAT-PAINTS',
      slug: 'paints',
      name_en: 'Paints, Putty & Primers',
      name_te: 'పెయింట్స్, పుట్టీ & ప్రైమర్స్',
      description_en: 'Distemper, Enamel, Emulsion (50ml to 1ltr+), Birla White putty, MYK Laticrete & rollers',
      description_te: 'డిస్టెంపర్, ఎనామెల్, ఎమల్షన్ (50ml–1ltr), బిర్లా వైట్ పుట్టీ, MYK లాటిక్రీట్ & రోలర్స్',
      icon: 'Paintbrush',
      pricing_mode: 'size_variants',
      field_schema_json: JSON.stringify({
        fields: ['size_variant', 'quantity', 'unit_price', 'total'],
        defaultVariants: ['50ml', '100ml', '200ml', '500ml', '1ltr'],
      }),
      sort_order: 4,
    },
    {
      id: 'CAT-HARDWARE',
      slug: 'hardware',
      name_en: 'General Hardware & Tools',
      name_te: 'జనరల్ హార్డ్‌వేర్ & టూల్స్',
      description_en: 'Fasteners, GI wire, MS nails, door fittings, agricultural tools & construction essentials',
      description_te: 'నట్లు, బోల్టులు, జిఐ వైర్, మేకులు, డోర్ ఫిట్టింగ్స్ & నిర్మాణ సామగ్రి',
      icon: 'Wrench',
      pricing_mode: 'unit_and_kg',
      field_schema_json: JSON.stringify({ fields: ['quantity', 'unit_price', 'per_kg_price', 'weight_kg', 'total'] }),
      sort_order: 5,
    },
  ];

  for (const c of cats) {
    statements.push({
      sql: `INSERT INTO categories (id, slug, name_en, name_te, description_en, description_te, icon, pricing_mode, field_schema_json, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [c.id, c.slug, c.name_en, c.name_te, c.description_en, c.description_te, c.icon, c.pricing_mode, c.field_schema_json, c.sort_order, now],
    });
  }

  const products = [
    {
      id: 'PRD-PPROPE',
      category_id: 'CAT-ROPES',
      name_en: 'PP & HDPE Plastic Rope Coils',
      name_te: 'PP & HDPE ప్లాస్టిక్ తాళ్లు (కాయిల్స్)',
      brand: 'Sri Venkata Ramana Ropes',
      sku: 'RP-PP-01',
      description_en: 'Heavy-duty yellow, green & blue PP ropes for agriculture, transport tying, borewells and general use.',
      description_te: 'వ్యవసాయం, లారీ లోడింగ్, బోరు బావులు మరియు గృహ అవసరాలకు బలమైన పసుపు, ఆకుపచ్చ & నీలం PP తాళ్లు.',
      pricing_mode: 'weight_kg',
      unit_label: 'Coil',
      base_price: 0,
      per_kg_price: 165,
      default_weight_kg: 10,
      variants_json: JSON.stringify([
        { label: '6mm Coil', weightKg: 5, perKgPrice: 170 },
        { label: '8mm Coil', weightKg: 10, perKgPrice: 165 },
        { label: '12mm Coil', weightKg: 15, perKgPrice: 160 },
        { label: '16mm Heavy Coil', weightKg: 20, perKgPrice: 158 },
      ]),
      specs_json: JSON.stringify({ Material: 'Virgin PP / HDPE', Colors: 'Yellow / Green / Blue' }),
      is_featured: 1,
      stock_qty: 65,
    },
    {
      id: 'PRD-SHADENET',
      category_id: 'CAT-FARMING',
      name_en: 'UV Agro Shade Net (50% / 75% / 90%)',
      name_te: 'UV ఆగ్రో షేడ్ నెట్ (50% / 75% / 90%)',
      brand: 'SVR Agro',
      sku: 'FRM-SN-75',
      description_en: 'UV stabilized green shade net rolls for nurseries, cattle sheds, polyhouses & terrace protection.',
      description_te: 'నర్సరీలు, పశువుల షెడ్లు & పంటల రక్షణ కోసం నాణ్యమైన గ్రీన్ UV షేడ్ నెట్ రోల్స్.',
      pricing_mode: 'weight_kg',
      unit_label: 'Roll',
      base_price: 0,
      per_kg_price: 220,
      default_weight_kg: 12,
      variants_json: JSON.stringify([
        { label: '50% Shade Roll', weightKg: 10, perKgPrice: 215 },
        { label: '75% Shade Roll', weightKg: 12, perKgPrice: 220 },
        { label: '90% Shade Roll', weightKg: 15, perKgPrice: 230 },
      ]),
      specs_json: JSON.stringify({ Width: '3 Meter', 'UV Protection': 'Yes' }),
      is_featured: 1,
      stock_qty: 28,
    },
    {
      id: 'PRD-MESH',
      category_id: 'CAT-FARMING',
      name_en: 'GI Linkmesh & Weldmesh Fencing Rolls',
      name_te: 'జిఐ లింక్‌మెష్ & వెల్డ్‌మెష్ ఫెన్సింగ్ రోల్స్',
      brand: 'SVR Fencing',
      sku: 'FRM-MSH-01',
      description_en: 'Rust-resistant galvanized chain linkmesh and heavy weldmesh rolls for farm fencing and construction.',
      description_te: 'పొలాల కంచెలు & నిర్మాణ రక్షణ కోసం తుప్పు పట్టని లింక్‌మెష్ మరియు వెల్డ్‌మెష్ రోల్స్.',
      pricing_mode: 'weight_kg',
      unit_label: 'Roll',
      base_price: 0,
      per_kg_price: 98,
      default_weight_kg: 25,
      variants_json: JSON.stringify([
        { label: 'Linkmesh 4ft Roll', weightKg: 20, perKgPrice: 98 },
        { label: 'Linkmesh 6ft Roll', weightKg: 30, perKgPrice: 96 },
        { label: 'Weldmesh 1x1 inch Roll', weightKg: 22, perKgPrice: 105 },
      ]),
      specs_json: JSON.stringify({ Finish: 'Hot-Dip GI', Application: 'Fencing / Safety' }),
      is_featured: 1,
      stock_qty: 30,
    },
    {
      id: 'PRD-GAMELA-CULT',
      category_id: 'CAT-FARMING',
      name_en: 'Cultivator Points & Iron / PVC Gamela',
      name_te: 'కల్టివేటర్ పాయింట్స్ & ఐరన్ / PVC గమేళా',
      brand: 'Kisan Heavy',
      sku: 'FRM-AG-02',
      description_en: 'Forged tractor cultivator shovel points plus heavy-duty Iron & virgin PVC Gamelas (mortar pans).',
      description_te: 'ట్రాక్టర్ కల్టివేటర్ పాయింట్లు మరియు బలమైన ఇనుప & PVC గమేళాలు.',
      pricing_mode: 'unit_and_kg',
      unit_label: 'Piece',
      base_price: 185,
      per_kg_price: 115,
      default_weight_kg: 2,
      variants_json: JSON.stringify([
        { label: 'Cultivator Point (Forged)', price: 240, weightKg: 2, perKgPrice: 120 },
        { label: 'PVC Heavy Gamela', price: 145, weightKg: 1.2 },
        { label: 'Iron Mortar Gamela', price: 210, weightKg: 2.1, perKgPrice: 100 },
      ]),
      specs_json: JSON.stringify({ Grade: 'Heavy Duty', Usage: 'Agriculture & Masonry' }),
      is_featured: 0,
      stock_qty: 80,
    },
    {
      id: 'PRD-FEVICOL',
      category_id: 'CAT-CARPENTRY',
      name_en: 'Fevicol Marine & Sheenlac Wood Polish',
      name_te: 'ఫెవికాల్ మెరైన్ & షీన్‌లాక్ వుడ్ పాలిష్',
      brand: 'Pidilite / Sheenlac',
      sku: 'CRP-FEV-M',
      description_en: 'Waterproof carpentry adhesive and rich Sheenlac wood polish finishes for doors, plywood & furniture.',
      description_te: 'తలుపులు, ప్లైవుడ్ మరియు ఫర్నీచర్ కోసం వాటర్‌ప్రూఫ్ ఫెవికాల్ మెరైన్ & షీన్‌లాక్ వుడ్ పాలిష్.',
      pricing_mode: 'unit_and_kg',
      unit_label: 'Jar / Tin',
      base_price: 420,
      per_kg_price: 395,
      default_weight_kg: 1,
      variants_json: JSON.stringify([
        { label: 'Fevicol Marine 1kg', price: 420, weightKg: 1, perKgPrice: 420 },
        { label: 'Fevicol Marine 5kg', price: 1975, weightKg: 5, perKgPrice: 395 },
        { label: 'Sheenlac Polish 1ltr', price: 380, weightKg: 1 },
      ]),
      specs_json: JSON.stringify({ Waterproof: 'Yes (Marine Grade)', Application: 'Doors & Plywood' }),
      is_featured: 1,
      stock_qty: 54,
    },
    {
      id: 'PRD-DOORS-PLY',
      category_id: 'CAT-CARPENTRY',
      name_en: 'Laminated Flush Doors, Plywood & Locks',
      name_te: 'లామినేటెడ్ డోర్లు, ప్లైవుడ్ & డోర్ తాళాలు',
      brand: 'SVR Timber & Locks',
      sku: 'CRP-DR-01',
      description_en: 'Seasoned teak-finish doors, BWR plywood sheets, SS door handles, hinges, and brass padlocks.',
      description_te: 'నాణ్యమైన తలుపులు, వాటర్‌ప్రూఫ్ ప్లైవుడ్, SS డోర్ హ్యాండిల్స్, కీలు & తాళాలు.',
      pricing_mode: 'size_variants',
      unit_label: 'Unit',
      base_price: 3200,
      per_kg_price: 0,
      default_weight_kg: 0,
      variants_json: JSON.stringify([
        { label: 'Designer Flush Door', price: 4500, stock: 12 },
        { label: '19mm Plywood Sheet', price: 2450, stock: 25 },
        { label: 'SS Handle & Lock Set', price: 680, stock: 40 },
      ]),
      specs_json: JSON.stringify({ Finish: 'Teak / Walnut', Durability: 'Termite Resistant' }),
      is_featured: 1,
      stock_qty: 77,
    },
    {
      id: 'PRD-PAINT-EMULSION',
      category_id: 'CAT-PAINTS',
      name_en: 'Distemper, Enamel & Emulsion Paints',
      name_te: 'డిస్టెంపర్, ఎనామెల్ & ఎమల్షన్ పెయింట్స్',
      brand: 'Asian Paints',
      sku: 'PNT-AP-01',
      description_en: 'Washable wall emulsion and gloss wood/metal enamel in 50ml, 100ml, 200ml, 500ml & 1ltr sizes.',
      description_te: '50ml, 100ml, 200ml, 500ml & 1ltr ప్యాక్‌లలో డిస్టెంపర్, ఎనామెల్ మరియు గోడల పెయింట్స్.',
      pricing_mode: 'size_variants',
      unit_label: 'Tin',
      base_price: 620,
      per_kg_price: 0,
      default_weight_kg: 0,
      variants_json: JSON.stringify([
        { label: '50ml', price: 48, stock: 40 },
        { label: '100ml', price: 85, stock: 35 },
        { label: '200ml', price: 155, stock: 30 },
        { label: '500ml', price: 340, stock: 25 },
        { label: '1ltr', price: 620, stock: 22 },
      ]),
      specs_json: JSON.stringify({ Finish: 'Distemper / Enamel / Emulsion' }),
      is_featured: 1,
      stock_qty: 152,
    },
    {
      id: 'PRD-PUTTY-ADHESIVE',
      category_id: 'CAT-PAINTS',
      name_en: 'Birla White Wall Putty & MYK Laticrete',
      name_te: 'బిర్లా వైట్ వాల్ పుట్టీ & MYK లాటిక్రీట్',
      brand: 'Birla White / MYK Laticrete',
      sku: 'PNT-BW-02',
      description_en: 'Smooth white cement wall care putty and high-strength MYK Laticrete tile adhesives.',
      description_te: 'గోడల నునుపుదనం కోసం బిర్లా వైట్ పుట్టీ మరియు టైల్స్ అతికించడానికి MYK లాటిక్రీట్.',
      pricing_mode: 'size_variants',
      unit_label: 'Bag',
      base_price: 780,
      per_kg_price: 0,
      default_weight_kg: 0,
      variants_json: JSON.stringify([
        { label: 'Birla White 20kg Bag', price: 480, stock: 30 },
        { label: 'Birla White 40kg Bag', price: 890, stock: 25 },
        { label: 'MYK Laticrete 20kg Bag', price: 540, stock: 28 },
      ]),
      specs_json: JSON.stringify({ Weight: '20kg / 40kg Bags', Quality: 'Factory Fresh' }),
      is_featured: 1,
      stock_qty: 83,
    },
  ];

  for (const p of products) {
    statements.push({
      sql: `INSERT INTO products (id, category_id, name_en, name_te, brand, sku, description_en, description_te, pricing_mode, unit_label, base_price, per_kg_price, default_weight_kg, variants_json, specs_json, image_url, is_featured, in_stock, stock_qty, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, 1, ?, ?, ?)`,
      args: [
        p.id, p.category_id, p.name_en, p.name_te, p.brand, p.sku,
        p.description_en, p.description_te, p.pricing_mode, p.unit_label,
        p.base_price, p.per_kg_price, p.default_weight_kg, p.variants_json,
        p.specs_json, p.is_featured, p.stock_qty, now, now,
      ],
    });
  }

  statements.push({
    sql: `INSERT INTO announcements (id, title_en, title_te, message_en, message_te, audience_type, priority, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, 'all', 'important', ?, ?)`,
    args: [
      'ANN-WELCOME',
      'Welcome to Sri Venkata Ramana Hardware & Plastic Ropes!',
      'శ్రీ వెంకటరమణ హార్డ్‌వేర్ & ప్లాస్టిక్ రోప్స్ కు స్వాగతం!',
      'All PP/Plastic Ropes, Agro Shade Nets, Doors, Plywood, Paints, Birla White, MYK Laticrete, Sheenlac, Linkmesh & Weldmesh are available. Message us directly on WhatsApp for rates and stock availability!',
      'PP ప్లాస్టిక్ తాళ్లు, షేడ్ నెట్స్, డోర్లు, ప్లైవుడ్, పెయింట్స్, బిర్లా వైట్, లింక్‌మెష్ & వెల్డ్‌మెష్ అన్నీ అందుబాటులో ఉన్నాయి. ధరలు & ఆర్డర్ల కోసం నేరుగా WhatsApp చేయండి!',
      ownerId,
      now,
    ],
  });

  await batchSql(statements);
}

async function ensureDefaultSettings() {
  const today = new Date().toISOString().slice(0, 10);
  const defaults = {
    last_updated_at: today,
    last_update_note_en: 'Initial catalog & portal launch',
    last_update_note_te: 'కొత్త కేటలాగ్ & పోర్టల్ అప్‌డేట్ చేయబడింది',
  };
  for (const [k, v] of Object.entries(defaults)) {
    await runSql('INSERT OR IGNORE INTO shop_settings (key, value) VALUES (?, ?)', [k, v]);
  }
}

async function initDb() {
  await initSchema();
  await seedIfEmpty();
  await ensureDefaultSettings();
}

module.exports = {
  client,
  DB_PATH,
  useRemoteTurso,
  queryAll,
  queryOne,
  runSql,
  batchSql,
  initDb,
};
