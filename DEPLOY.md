# Deployment Guide — Sri Venkata Ramana Hardware and Plastic Ropes

**Shop Details Configured**:
- **Phone / WhatsApp**: `+91 93811 54509`
- **Address**: `Opp to Shivaji Statue, Pedda Bazar, Salur - 535591`
- **Owner Login**: `VRRLMJ` / `Junnu#2006` (Owner-Only Mode enabled by default)

---

## Option 1: Deploy to Cloud (Railway or Render — 24/7 Public HTTPS Link)

Both Railway and Render support this full-stack Node 22 + WebSocket + SQLite app out of the box.

### A. Push Project to GitHub
```powershell
cd C:\Users\manoh\.gemini\antigravity\scratch\svr-hardware-suite
git init
git add .
git commit -m "Initial production release - SVR Hardware Salur"
```
Create a private/public repository on GitHub and push:
```powershell
git remote add origin https://github.com/<your-username>/svr-hardware-salur.git
git branch -M main
git push -u origin main
```

### B. Deploy on Railway (Recommended for Persistent SQLite Volume)
1. Go to [railway.app](https://railway.app) → **New Project → Deploy from GitHub Repo** → select `svr-hardware-salur` (uses the included `Dockerfile` automatically).
2. Add a **Volume** mounted at `/data` (this keeps your SQLite database & uploaded product photos permanently safe across redeploys).
3. In **Variables**, set:
   - `NODE_ENV=production`
   - `JWT_SECRET=<any-long-random-secret>`
   - `SVR_DB_PATH=/data/svr_hardware.sqlite`
   - `SVR_UPLOADS_DIR=/data/uploads`
   - `OTP_DEV_PREVIEW=false`
   - `WHATSAPP_PROVIDER=owner_relay` (or `meta_cloud` / `twilio` with your API keys)
4. Generate a public domain in **Settings → Networking** (e.g. `https://svr-hardware-salur.up.railway.app`).

### C. Deploy on Render (`render.yaml` Blueprint)
1. Go to [render.com](https://render.com) → **New → Blueprint** → connect your GitHub repository.
2. Render automatically reads `render.yaml`, builds `web/` + `server/`, attaches a `/data` persistent disk, and deploys at `https://svr-hardware-salur.onrender.com`.

---

## Option 2: Zero-Cost Public HTTPS from Your Shop PC (Cloudflare Tunnel)

If you prefer hosting right on your shop computer with **zero monthly hosting charges** and keeping the database on your own PC:
1. Install Cloudflare Tunnel (`winget install Cloudflare.cloudflared`).
2. Start your shop server (`start-svr-app.bat`).
3. Run:
   ```powershell
   cloudflared tunnel --url http://localhost:4000
   ```
   Cloudflare gives you an instant `https://....trycloudflare.com` URL (or bind your own domain like `svrhardwaresalur.com` for permanent URLs!).

---

## Pointing the Android APK to Your Deployed URL

Once you have your live `https://...` URL:
1. **Option A (No rebuild needed)**: Open the app on any Android phone → tap **Login → ⚙️ (Server Icon)** → paste `https://your-live-url` → **Save & Connect**.
2. **Option B (Pre-bake URL into APK)**: Rebuild the APK once with `VITE_API_URL` set so anyone who downloads `SVR-Hardware-Mobile.apk` connects automatically:
   ```powershell
   $env:VITE_API_URL="https://your-live-url"
   .\build-apk.bat
   ```
