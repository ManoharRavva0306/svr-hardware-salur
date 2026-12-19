# Sri Venkata Ramana Hardware and Plastic Ropes
### Unified Synced Website & Android Mobile App (English + తెలుగు)

A complete digital shop operations platform built for **Sri Venkata Ramana Hardware and Plastic Ropes**, solving daily customer follow-up calls, handwritten credit books, and WhatsApp photo product requests—with **real-time WebSocket + SQLite sync** between the Website and the Android Mobile App.

---

## 🌟 Core Features Implemented

1. **Promotional Shop Showcase & Bilingual Catalog (English & తెలుగు)**
   - Public storefront highlighting Plastic Ropes, Farming Shade Nets, Carpentry Adhesives, Paints, General Hardware & Plumbing Pipes.
   - Instant bilingual toggle (`EN / తెలుగు`) across every screen, status label, category, and digital receipt.
   - Dynamic category-specific product structures:
     - **Farming / Shade Net**: Weight (kg), Quantity, ₹/Kg Price, Auto Total.
     - **Plastic Ropes**: Diameter/Coil Weight, Quantity, ₹/Kg Price, Auto Total.
     - **Carpentry / Fevicol Marine**: Quantity, Unit Price + Per-Kg Price.
     - **Paints**: Multi-size variants (`50ml`, `100ml`, `200ml`, `500ml`, `1ltr`), Quantity, Unit Price, Auto Total.
     - **Custom Categories**: Owner can create new categories with tailored pricing rules anytime.

2. **Role-Based Logins (Owner/Admin, Staff, Customer)**
   - **Customer & Staff Onboarding**: Owner adds customer details, assigns Customer Type (`Carpenter`, `Customer`, `Contractor`, `Farmer`, `Plumber`, `Painter`, `Wholesale`, or custom), gets auto-generated **User ID** + **Randomly Generated Password** + 1-click **WhatsApp Credential Share**.
   - **WhatsApp OTP Password Change**: Users can verify and change their assigned password via 6-digit OTP linked to the mobile number given to the Owner.

3. **Auto Billing & Customer Credit Ledger (Zero Handwritten Searching)**
   - **Auto Billing (POS)**: Pick catalog products (or custom items), set/adjust selling price per item live at billing time, choose Credit / Cash / UPI / Partial, add **Person Who Took It** & **Description**, save & print/share Digital Receipt.
   - **Daily Credit by User ID**: Fast daily credit entry with `User ID`, `Total Bill Credit`, `Person Who Took It`, and `Additional Description`.
   - **Instant Search & Bill Retrieval**: Search saved bills by Customer Name, User ID, Customer Type, Bill #, Person Who Took It, or Date Range.

4. **Customer Product Requests (Live Camera + Gallery + Custom Category)**
   - Upload photos from device or capture live camera photos directly.
   - Select category & product—or type a custom category/product name if not listed—with Quantity & Needed-By Date.
   - **Live Order Status Tracker**: `Ordered` → `By Date It Will Reach` → `Received (In Shop)` → `Dispatched` (with Transport/Vehicle/Driver details).

5. **Staff Workspace (Strictly Zero Billing Visibility)**
   - View & update customer order statuses, expected arrival dates, and dispatch transport details.
   - Submit **Wanting Products for Shop** requests to the Owner dashboard.
   - View daily **Present / Absent** attendance by selecting any date (updated by Owner at end of day).
   - **Strict API & UI Isolation**: Billing, prices, and customer credit balances are completely blocked (`403 Forbidden`) for Staff accounts.

6. **Announcements Page**
   - Publish **Common announcements** (All / Customers / Staff) OR **Individual announcements** targeted to 1, 2, or more users by **User ID**.

---

## 📁 Project Structure

```text
svr-hardware-suite/
├── server/                 # Node.js + Express + SQLite + WebSocket Sync API + WhatsApp OTP
├── web/                    # React + TypeScript + Tailwind Website + Capacitor Android App
│   └── android/            # Native Android Gradle project & APK output
└── start-svr-app.bat       # One-click launcher for Website + API + Mobile Sync
```

---

## 🚀 Quick Start (Website + Sync Server)

1. Double-click `start-svr-app.bat` (or run inside `server/`):
   ```powershell
   cd server
   npm start
   ```
2. Open **http://localhost:4000** in your browser.
3. Download the Android Mobile App directly from the Website landing page or `/download/svr-hardware-app.apk` (built at `SVR-Hardware-Mobile.apk`).
4. On phones connected to the same Wi-Fi, open the **Mobile/LAN Sync URL** shown on the Owner Dashboard (e.g., `http://192.168.x.x:4000`) or paste it into the Android APK's Server Connection settings (`⚙️` icon in the Login modal).

---

## 📱 WhatsApp Updates & OTP Setup (`server/.env`)

Every order status update, arrival date, transport note, digital bill, credit entry, announcement, and password OTP prepares/sends formatted WhatsApp messages (`owner_relay` 1-click WhatsApp links by default, or fully automated via Meta/Twilio API).

To automate WhatsApp delivery in the background without clicking send links, edit `server/.env`:

### Option A: Meta WhatsApp Business Cloud API (Official)
```env
WHATSAPP_PROVIDER=meta_cloud
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_permanent_access_token
```

### Option B: Twilio WhatsApp API
```env
WHATSAPP_PROVIDER=twilio
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
```

---

## 🔐 Access Mode

- By default, **Owner-Only Access Mode** is active (`access_mode = owner_only`) and all demo accounts have been removed.
- When you are ready to allow Customers and Shop Staff to sign in, flip the **Portal Access Mode** switch on the Owner Dashboard.
