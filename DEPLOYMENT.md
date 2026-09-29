# ApplyTogether — Deployment & Production Operations Guide

This guide details the exact steps to deploy **ApplyTogether** as a single, unified Node.js Web Service on **Render** that serves both the compiled React frontend (SPA) and the Express API from the same origin, as well as reference configuration for other hosting targets.

---

## 1. Primary Target: Render Single Web Service

### Architecture & Same-Origin Design
- **Single Origin**: The Express server serves both the production React bundle (`client/dist`) and all `/api/*` endpoints from a single HTTPS origin (e.g. `https://applytogether.onrender.com`).
- **No Cross-Origin Issues**: Because the frontend and backend share the exact same host:
  - Authentication cookies (`applytogether_token`) with `SameSite=Lax; HttpOnly; Secure` work out of the box without cross-site cookie blocking.
  - Browser fetch requests directly target `/api/*` without CORS preflight latency.
- **Robust Path Resolution**: Static file serving uses `import.meta.url` module-relative paths to resolve `client/dist`, operating reliably regardless of the working directory.
- **Express 5 SPA Fallback**: Unmatched `/api/*` requests immediately return JSON 404 responses. Client-side routes (e.g., `/dashboard`, `/groups/:id`) are served `index.html` via Express 5 named splat route syntax (`/{*splat}`).
- **Lightweight Health Checks**: `GET /api/health` responds with HTTP 200 independently of MongoDB Atlas, Google OAuth, or Cloudinary availability, preventing deploy hangs.

---

## 2. Render Blueprint & Configuration (`render.yaml`)

A root-level `render.yaml` Blueprint is provided in the repository root:

```yaml
services:
  - type: web
    name: applytogether
    runtime: node
    plan: free
    buildCommand: npm ci --prefix server && npm ci --prefix client && npm run build --prefix client
    startCommand: npm --prefix server start
    healthCheckPath: /api/health
    envVars:
      - key: NODE_VERSION
        value: 24.21.0
      - key: NODE_ENV
        value: production
      - key: JWT_EXPIRES_IN
        value: 7d
      - key: MONGODB_URI
        sync: false
      - key: JWT_SECRET
        sync: false
      - key: CLIENT_URL
        sync: false
      - key: PUBLIC_APP_URL
        sync: false
      - key: CLOUDINARY_CLOUD_NAME
        sync: false
      - key: CLOUDINARY_API_KEY
        sync: false
      - key: CLOUDINARY_API_SECRET
        sync: false
      - key: GOOGLE_CLIENT_ID
        sync: false
      - key: GOOGLE_CLIENT_SECRET
        sync: false
      - key: GOOGLE_REDIRECT_URI
        sync: false
      - key: GOOGLE_TOKEN_ENCRYPTION_KEY
        sync: false
```

### Free Plan Limitations & Operational Notes
- **Inactivity Spin-Down**: Render's Free instance types spin down after 15 minutes of zero inbound traffic.
- **Cold Start Latency**: The first request to a spun-down service will incur a ~50-second delay while the container boots.
- **Ephemeral Disk**: Local disk storage is erased on each restart or deploy. All resumes and attachments must use external storage (Cloudinary).
- **Outbound IPs**: Render assigns dynamic IPs. MongoDB Atlas must allow connections from `0.0.0.0/0`.
- **Port Assignment**: Do **not** manually configure `PORT` in Render. Render assigns a dynamic port and sets the `PORT` environment variable automatically, which Express binds to on `0.0.0.0`.

---

## 3. Required Environment Variables on Render

Configure these variables in the **Render Dashboard** (**Web Service** → **Environment**):

| Variable Name | Required | Description & Format | Example / Format |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | **Yes** | Set to `production`. | `production` |
| `MONGODB_URI` | **Yes** | Production MongoDB Atlas connection string. | `mongodb+srv://<user>:<password>@cluster0.xxx.mongodb.net/applytogether` |
| `JWT_SECRET` | **Yes** | Long, cryptographically random secret string. | `64+ char random string` |
| `JWT_EXPIRES_IN` | No | JWT token expiry duration (default: `7d`). | `7d` |
| `CLIENT_URL` | **Yes** | Public HTTPS origin of the service (no trailing slash). | `https://applytogether.onrender.com` |
| `PUBLIC_APP_URL` | **Yes** | Public HTTPS origin for open tracking pixel generation. | `https://applytogether.onrender.com` |
| `CLOUDINARY_CLOUD_NAME` | Optional* | Cloudinary cloud identifier for resume uploads. | `your_cloud_name` |
| `CLOUDINARY_API_KEY` | Optional* | Cloudinary API Key. | `123456789012345` |
| `CLOUDINARY_API_SECRET` | Optional* | Cloudinary API Secret. | `your_api_secret` |
| `GOOGLE_CLIENT_ID` | Optional* | Google OAuth 2.0 Client ID for Gmail API sending. | `xxxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Optional* | Google OAuth 2.0 Client Secret. | `GOCSPX-xxxx` |
| `GOOGLE_REDIRECT_URI` | Optional* | Full OAuth callback URL. | `https://applytogether.onrender.com/api/gmail/oauth/callback` |
| `GOOGLE_TOKEN_ENCRYPTION_KEY` | Optional* | Exactly 64 hex characters (32 bytes AES-256 key). | `node -e "console.log(crypto.randomBytes(32).toString('hex'))"` |

*\* Note: Optional services boot safely without crashing; unconfigured features return HTTP 503 upon access.*

---

## 4. External Services Configuration

### A. MongoDB Atlas
1. Open [MongoDB Atlas Dashboard](https://cloud.mongodb.com/).
2. Navigate to **Network Access** → **IP Access List**.
3. Click **Add IP Address** → Choose **Allow Access from Anywhere** (`0.0.0.0/0`).
4. In **Database Access**, verify that your database user has read and write permissions to the application database.

### B. Google Cloud Console (Gmail API & OAuth)
1. Open [Google Cloud Console](https://console.cloud.google.com/) → Select your project.
2. Ensure **Gmail API** is enabled under **APIs & Services** → **Library**.
3. Go to **APIs & Services** → **Credentials** → Select your OAuth 2.0 Web Client:
   - **Authorized JavaScript origins**:
     - `http://localhost:5173` (local Vite dev)
     - `https://<your-service>.onrender.com` (production Render domain)
   - **Authorized redirect URIs**:
     - `http://localhost:5000/api/gmail/oauth/callback` (local backend)
     - `https://<your-service>.onrender.com/api/gmail/oauth/callback` (production callback)
4. In **OAuth consent screen**:
   - Ensure scopes include: `openid`, `.../auth/userinfo.email`, `https://www.googleapis.com/auth/gmail.send`.
   - If in **Testing** mode, add student Google accounts to the **Test users** list.

### C. Cloudinary (Resume & Attachment Storage)
1. Copy **Cloud Name**, **API Key**, and **API Secret** from the [Cloudinary Console](https://console.cloudinary.com/).
2. Paste them into the Render Web Service environment variables.

---

## 5. Local Development Workflow

Both frontend and backend run independently in local development:

```bash
# Terminal 1 — Backend (Express listening on 0.0.0.0:5000)
cd server
npm run dev

# Terminal 2 — Frontend (Vite running on port 5173 with proxy to port 5000)
cd client
npm run dev
```

- In development, Vite's proxy forwards all `/api/*` calls from `http://localhost:5173` to `http://localhost:5000`.
- In production, the React SPA is compiled into `client/dist` and served directly by the Express server on `process.env.PORT`.

---

## 6. Verification & Production Smoke Testing

To test the production build locally before pushing to Render:

```bash
# 1. Build client SPA
npm ci --prefix server
npm ci --prefix client
npm run build --prefix client

# 2. Run backend in production mode from repo root
npm --prefix server start
```

Verify:
- `GET http://localhost:5000/api/health` → `{"status":"ok", ...}`
- `GET http://localhost:5000/api/unknown-endpoint` → `{"success":false, "message":"Cannot GET /api/unknown-endpoint"}`
- `GET http://localhost:5000/` → Serves `index.html`
- `GET http://localhost:5000/dashboard` → Serves `index.html` (SPA fallback)
