# 100% Free Forever Deployment Guide — Sri Venkata Ramana Hardware & Plastic Ropes

**Shop Details Configured**:
- **Phone / WhatsApp**: `+91 93811 54509`
- **Address**: `Opp to Shivaji Statue, Pedda Bazar, Salur - 535591`
- **Owner Login**: `VRRLMJ` / `Junnu#2006` (`owner_only` mode active by default)

---

## Option 1: 100% Free Forever on Render + Turso Cloud SQLite (`$0/month`, Zero Data Loss)

Render's **Free Plan** resets local files when sleeping, so this project uses **Turso Free Cloud SQLite** (free tier: 9 GB storage, 500 DBs) to store all shop records **and** uploaded product images permanently inside the database.

### Step 1: Create Your Free Turso Database (1 Minute, No Credit Card)
1. Go to [turso.tech](https://turso.tech) and sign in with GitHub.
2. Create a database (e.g., `svr-hardware-salur`).
3. Copy your:
   - **Database URL** (`libsql://svr-hardware-salur-....turso.io`)
   - **Auth Token** (create token with Read & Write access)

### Step 2: Deploy Free on Render
1. Go to [render.com](https://render.com) and sign in with GitHub.
2. Click **New → Blueprint** (or **New → Web Service → Free**).
3. Select `ManoharRavva0306/svr-hardware-salur`.
4. Render automatically reads [render.yaml](file:///C:/Users/manoh/.gemini/antigravity/scratch/svr-hardware-suite/render.yaml) (`plan: free`) and prompts you to paste:
   - `TURSO_DATABASE_URL` = *(your `libsql://...` URL)*
   - `TURSO_AUTH_TOKEN` = *(your Turso auth token)*
5. Click **Apply / Deploy** — your live website will be up at `https://svr-hardware-salur.onrender.com` (or similar)!

*(Tip: Render free tier sleeps after 15 min of no traffic and wakes in ~30 sec on the next visit. You can optionally add a free UptimeRobot monitor pinging `https://your-url.onrender.com/api/health` every 14 minutes so it stays warm during shop hours!)*

---

## Option 2: 100% Free Self-Hosted Public HTTPS on Your Shop PC (Cloudflare Tunnel)

Zero external database signup, zero cold-start sleep, unlimited local storage:
1. Run `start-svr-app.bat` on your Windows PC.
2. Install Cloudflare Tunnel once:
   ```powershell
   winget install Cloudflare.cloudflared
   ```
3. Run:
   ```powershell
   cloudflared tunnel --url http://localhost:4000
   ```
   This gives you a free public `https://....trycloudflare.com` URL immediately.

---

## Connecting the Android APK to Your Live Free URL

Once your Render or Cloudflare HTTPS URL is live:
- **Instant manual connect**: Open the Android app → tap **Owner Login → ⚙️ (Server Icon)** → paste `https://your-live-url` → **Save & Connect**.
- **Pre-baked APK rebuild**: Run this once with your live URL so anyone downloading `SVR-Hardware-Mobile.apk` connects automatically:
  ```powershell
  $env:VITE_API_URL="https://your-live-url"
  .\build-apk.bat
  ```
