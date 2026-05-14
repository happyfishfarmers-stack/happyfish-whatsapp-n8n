# HappyFish Farmers — WhatsApp AI stack (WAHA + n8n + OpenAI + Sheets)

This folder is a **standalone** deployment package (separate from the Next.js `happyfish-farmers` app). It gives you:

- **WAHA** — WhatsApp HTTP API (scan QR, send/receive messages).
- **n8n** — Visual automation that receives WAHA webhooks, calls OpenAI, writes Google Sheets, and sends replies.
- **Importable workflow** — `happyfish-chatbot-workflow.json`.
- **Optional Google Apps Script** — `google-apps-script.js` (booking confirmations via WAHA).

Business facts (prices, Airtel number, tone, languages) are embedded in the workflow’s **Code Build OpenAI Body** / system prompt so they stay consistent with **HappyFish Farmers** (Lusaka, Zambia).

---

## 1. Prerequisites

| Item | Why |
|------|-----|
| **Docker Desktop** (Windows/Mac) or Docker Engine + Compose (Linux) | Runs WAHA + n8n |
| **Railway.app account** (optional) or any VPS with HTTPS | Public URL for n8n webhooks |
| **OpenAI API key** | GPT-4o-mini + Whisper |
| **Google Cloud project** + **Sheets API** + OAuth consent | n8n → Google Sheets append |
| **WhatsApp number** you can scan with WAHA | Business or test line |

---

## 2. Quick start (local Docker)

1. Copy environment file:
   ```bash
   cd happyfish-whatsapp-n8n
   cp env.template .env
   ```
2. Edit **`.env`**: set `WAHA_API_KEY`, dashboard password, n8n basic auth, `OPENAI_API_KEY`, `OWNER_WHATSAPP_NUMBER` (digits only, e.g. `260977563853`), `OWNER_CHAT_ID` (e.g. `260977563853@c.us`), `GOOGLE_SHEETS_ID`, and for local testing leave:
   ```env
   N8N_HOST=http://localhost:5678
   WEBHOOK_URL=http://localhost:5678/
   ```
3. Start stack:
   ```bash
   docker compose up -d
   ```
4. Open **WAHA Swagger / dashboard**: `http://localhost:3000` (login from `.env`).
5. Open **n8n**: `http://localhost:5678` (basic auth from `.env`).
6. In WAHA, **start session** `default` and **scan QR** (WhatsApp → Linked devices).
7. In n8n: **Import** `happyfish-chatbot-workflow.json`, add credentials (OpenAI via env is already used in HTTP nodes; **Google Sheets** needs OAuth in the “Google Sheets Append” node).
8. Activate workflow and copy the **production webhook URL** of node `WAHA Webhook` (path `/webhook/happyfish-waha` or as shown in n8n).
9. In WAHA, configure **webhooks** to `POST` that URL for message events (see WAHA docs → Webhooks; event names vary by engine, e.g. `message`, `message.any`).

> **Local caveat:** WhatsApp Cloud cannot reach `localhost`. Use **ngrok**, **Cloudflare Tunnel**, or deploy to Railway for a public HTTPS URL (next section).

---

## 3. Deploy on Railway (recommended: two services + `railway.toml`)

Railway does **not** run `docker-compose.yml` as one unit; each compose service maps to its own Railway service. This repo includes **config-as-code** for the **n8n** service:

| File | Purpose |
|------|---------|
| **`railway.toml`** | Build with root `Dockerfile`, health check `/healthz`, restart on failure |
| **`Dockerfile`** | `FROM n8nio/n8n:latest` + `scripts/railway-n8n-entrypoint.sh` so **Railway `PORT`** maps to **`N8N_PORT`** |
| **`scripts/railway-n8n-entrypoint.sh`** | Binds n8n to `$PORT` when present |

### 3a. Service A — n8n (GitHub → this repo)

1. **New Project** → **Deploy from GitHub** → select this repository (or a fork).
2. Railway will detect **`railway.toml`** and build the root **`Dockerfile`**.
3. In the n8n service **Variables**, set at minimum:

   | Variable | Example / note |
   |----------|----------------|
   | `N8N_PORT` | `${{PORT}}` (Railway **Reference Variable** → `PORT` of this service) |
   | `N8N_PROTOCOL` | `https` |
   | `N8N_HOST` | Your public n8n URL, e.g. `https://n8n-production-xxxx.up.railway.app` |
   | `WEBHOOK_URL` | Same base + trailing slash: `https://n8n-production-xxxx.up.railway.app/` |
   | `N8N_BASIC_AUTH_ACTIVE` | `true` |
   | `N8N_BASIC_AUTH_USER` / `N8N_BASIC_AUTH_PASSWORD` | Your admin login |
   | `OPENAI_API_KEY` | From OpenAI |
   | `WAHA_API_KEY` | Same secret you set on WAHA |
   | `WAHA_INTERNAL_URL` | See **3c** (private URL to WAHA) |
   | `OWNER_WHATSAPP_NUMBER` | e.g. `260977563853` |
   | `OWNER_CHAT_ID` | e.g. `260977563853@c.us` |
   | `GOOGLE_SHEETS_ID` | Spreadsheet ID |

4. **Networking** → **Generate Domain** for n8n (public HTTPS). Put that host into `N8N_HOST` and `WEBHOOK_URL`.

### 3b. Service B — WAHA (Docker image)

1. In the **same** Railway project → **New** → **Docker Image**.
2. Image: **`devlikeapro/waha:latest`**.
3. **Variables** (align with [WAHA docs](https://waha.devlike.pro/)):

   | Variable | Example |
   |----------|---------|
   | `WAHA_API_KEY` | Same value as on n8n |
   | `WHATSAPP_DEFAULT_ENGINE` | `WEBJS` |
   | `WHATSAPP_SWAGGER_USERNAME` | e.g. `admin` |
   | `WHATSAPP_SWAGGER_PASSWORD` | Strong password |

4. Optionally **Generate Domain** for WAHA if you need the dashboard from the browser (Swagger). WhatsApp traffic still uses WAHA’s listening port inside the container (**3000**).

### 3c. Private networking (n8n → WAHA)

1. Rename the WAHA service slug to something short, e.g. **`waha`** (service settings).
2. On the **n8n** service, set:

   ```env
   WAHA_INTERNAL_URL=http://waha.railway.internal:3000
   ```

   Use **your actual WAHA service name** in place of `waha` if different (pattern: `http://<service-slug>.railway.internal:3000`).

3. Redeploy n8n after changing variables.

### 3d. One-click from template (optional)

You can also start from Railway’s n8n guide and replace the image with this repo so you keep **`railway.toml`** + **Dockerfile** behaviour: [Self-host n8n on Railway](https://docs.railway.com/guides/n8n).

---

## 4. Google Sheet setup

1. Create a spreadsheet **“HappyFish Bookings”** (name can differ; ID goes in `.env`).
2. Add a tab **exactly** named: `HappyFish Bookings`.
3. Row 1 headers:
   `Timestamp | Customer Phone | Name | Service | Date | Status`
4. Copy the **Spreadsheet ID** from the URL (`.../d/<THIS_ID>/edit`) → `GOOGLE_SHEETS_ID` in `.env`.
5. In n8n, open **Google Sheets Append** → **Credentials** → connect Google OAuth and allow Sheets scope.

---

## 5. WAHA → n8n webhook

1. After the workflow is active, n8n shows a **Webhook URL** like:
   `https://<your-n8n-host>/webhook/happyfish-waha`
2. In WAHA (Sessions → Webhooks / or YAML config depending on version), register:
   - **URL:** that webhook  
   - **Events:** incoming messages (e.g. `message` / `message.any` — check your WAHA version docs).

If WAHA sends a different JSON shape, adjust **Code Router** in n8n (first Code node) to map `from`, `body`, `id`, and `media.url`.

---

## 6. Test end-to-end

1. Send **“Hi”** from your phone to the WhatsApp number linked to WAHA.
2. n8n **Executions** should show a new run.
3. You should get the **welcome menu** on first message of the day (see system prompt in **Code Build OpenAI Body**).
4. Send **“human”** → you should get the handoff text + owner notification (owner must have `OWNER_CHAT_ID` correct).

---

## 7. Update business copy / prices

- Open workflow → **Code Build OpenAI Body** → edit the `system` string (services, Airtel number, booking META format).
- Keep **META line format** exactly: `META:booking|Full Name|Service|Date` so **Code Parse AI** can detect bookings.

---

## 8. Common errors

| Symptom | Fix |
|---------|-----|
| n8n webhook never fires | `WEBHOOK_URL` must be public HTTPS; workflow **Active**; WAHA webhook URL correct |
| `401` from WAHA | `X-Api-Key` must match `WAHA_API_KEY` in n8n env |
| `Invalid supabaseUrl` (wrong project) | N/A here — different app |
| OpenAI `401` | `OPENAI_API_KEY` in n8n container env |
| Google Sheets fails | OAuth + sheet tab name + header row + `GOOGLE_SHEETS_ID` |
| Voice note not transcribed | `mediaUrl` missing in payload — extend **Code Router** for your WAHA engine |
| Duplicate replies | Dedupe uses workflow static data — **clears when n8n restarts**; for production use Redis/Sheets dedupe |

---

## 9. Human handoff

Triggers include: `human`, `agent`, `speak to someone`, `real person`, `speak to a human`, exact `help`, or menu `5` / `5️⃣`.

Set **`OWNER_CHAT_ID`** to the owner’s WhatsApp JID, e.g. `260977563853@c.us`.

---

## 10. Optional: Chatwoot

Create a **Chatwoot** inbox, get API token, and add HTTP nodes after **IF Human** to create a conversation and message — not included in the JSON to keep import size small; extend the true branch.

---

## File checklist

| File | Purpose |
|------|---------|
| `docker-compose.yml` | Local dev: WAHA + n8n |
| `railway.toml` | Railway n8n: Dockerfile build + `/healthz` + restart policy |
| `Dockerfile` | n8n image + Railway `PORT` → `N8N_PORT` wrapper |
| `scripts/railway-n8n-entrypoint.sh` | Entrypoint used by `Dockerfile` |
| `env.template` | Copy → `.env` |
| `happyfish-chatbot-workflow.json` | n8n import |
| `google-apps-script.js` | Optional Sheet → WAHA confirmation |
| `README.md` | This guide |

---

## Deploy order (recommended)

**Local (Docker Compose)**

1. **`.env`** filled (keys, owner phone, sheet ID).  
2. **`docker compose up -d`** (WAHA + n8n).  
3. **WAHA** — scan QR, session `default` running.  
4. **n8n** — import workflow, add **Google Sheets** credential, set env vars.  
5. **Activate** workflow, copy **webhook URL**.  
6. **WAHA** — register webhook to n8n.  
7. **Send test message**.

**Railway**

1. Create project → deploy **n8n** from Git (uses `railway.toml` + `Dockerfile`).  
2. Add **WAHA** service from image `devlikeapro/waha:latest`.  
3. Set variables on both services (see §3); **`WAHA_INTERNAL_URL`** on n8n = `http://<waha-slug>.railway.internal:3000`.  
4. Generate public domain for **n8n**; set **`N8N_HOST`** + **`WEBHOOK_URL`**.  
5. Import workflow, activate webhook, point WAHA at n8n webhook URL.

---

## Before going live — replace placeholders

- `WAHA_API_KEY`, dashboard password, `N8N_BASIC_AUTH_*`  
- `OPENAI_API_KEY`  
- `OWNER_WHATSAPP_NUMBER` / `OWNER_CHAT_ID`  
- `GOOGLE_SHEETS_ID`  
- Public `N8N_HOST` / `WEBHOOK_URL`  

Never commit real `.env` to git.
