# ApplyTogether — Vercel Deployment & Configuration Guide

This guide details the exact steps to deploy the **ApplyTogether** application to Vercel as two independent projects:
1. **Backend Project**: Node.js 24 + Express 5 serverless API (`server/`)
2. **Frontend Project**: React 19 + Vite SPA (`client/`)

---

## 1. Architecture & Deployment Model

- **Separate Vercel Projects**: Both projects are deployed independently from this mono-repo by setting their respective Root Directory in Vercel.
- **Same-Origin API Architecture**: The client's `client/vercel.json` rewrites `/api/:path*` to the deployed backend URL before applying the SPA fallback.
  - Keeps authentication cookies (`SameSite=Lax`, `Secure`, `HttpOnly`) same-origin with the frontend domain.
  - Bypasses cross-site cookie restrictions (such as Safari ITP and Chrome third-party cookie blocking).
  - Routes OAuth callbacks (`/api/gmail/oauth/callback`) and tracking pixel requests (`/api/email-tracking/:token.gif`) through the same public origin.
- **Serverless-Optimized Backend**:
  - Connection pooling: MongoDB connections and connection promises are cached across warm function invocations (`mongoose.connection.readyState === 1`).
  - Durable state: Rate limits and OAuth transactions are stored in MongoDB, not in-memory maps or local disk.
  - File upload limits: Maximum resume and attachment uploads are strictly capped at 4 MB to stay safely under Vercel's 4.5 MB request body limit.

---

## 2. Deployment Order

Follow this deployment order to avoid broken circular references:

1. **Deploy Backend (`server/`)** to obtain the backend URL (e.g., `https://applytogether-api.vercel.app`).
2. **Update `client/vercel.json`** with the backend URL.
3. **Deploy Frontend (`client/`)** to obtain the frontend URL (e.g., `https://applytogether.vercel.app`).
4. **Update Backend Environment Variables** (`CLIENT_URL`, `PUBLIC_APP_URL`) in Vercel and redeploy the backend.
5. **Configure Google Cloud Console** with the production redirect URIs and origins.

---

## 3. Project 1: Backend Deployment (`server/`)

### Vercel Project Settings
| Setting | Value |
| :--- | :--- |
| **Project Name** | `applytogether-api` (or your chosen name) |
| **Framework Preset** | `Other` |
| **Root Directory** | `server` |
| **Build Command** | Leave blank (default) |
| **Output Directory** | Leave blank (default) |
| **Node.js Version** | `24.x` (configured in `server/package.json` engines) |

### Backend Environment Variables
Configure these in the Vercel Dashboard (**Settings** → **Environment Variables**):

| Variable Name | Required | Target Environment | Description & Format |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | Production & Preview | Set to `production`. |
| `PORT` | No | Production | Defaults to `5000` (used for local listeners; Vercel automatically sets port for functions). |
| `MONGODB_URI` | Yes | Production & Preview | Production MongoDB connection string (e.g., MongoDB Atlas `mongodb+srv://...`). |
| `JWT_SECRET` | Yes | Production & Preview | Long, cryptographically random secret string. |
| `JWT_EXPIRES_IN` | No | Production & Preview | Defaults to `7d`. |
| `CLIENT_URL` | Yes | Production | Stable public frontend URL: `https://<frontend-project>.vercel.app` (no trailing slash). |
| `PUBLIC_APP_URL` | Yes | Production | Stable public frontend URL: `https://<frontend-project>.vercel.app` (used for tracking pixel URL generation). |
| `CLOUDINARY_CLOUD_NAME` | Optional* | Production | Cloudinary Cloud Name for resume storage. |
| `CLOUDINARY_API_KEY` | Optional* | Production | Cloudinary API Key. |
| `CLOUDINARY_API_SECRET` | Optional* | Production | Cloudinary API Secret. |
| `GOOGLE_CLIENT_ID` | Optional* | Production | Google Cloud OAuth 2.0 Web Client ID. |
| `GOOGLE_CLIENT_SECRET` | Optional* | Production | Google Cloud OAuth 2.0 Web Client Secret. |
| `GOOGLE_REDIRECT_URI` | Optional* | Production | `https://<frontend-project>.vercel.app/api/gmail/oauth/callback` (or direct backend URL `https://<backend-project>.vercel.app/api/gmail/oauth/callback`). |
| `GOOGLE_TOKEN_ENCRYPTION_KEY` | Optional* | Production | Exactly 64 hex characters (32 bytes AES-256 key). **Never rotate or change this key after tokens are encrypted.** |

*\* Note: The backend boots safely without Cloudinary and Google OAuth credentials; endpoints for unconfigured features return HTTP 503 instead of crashing.*

---

## 4. Project 2: Frontend Deployment (`client/`)

### Configure Backend Rewrite
Before deploying the client, open [`client/vercel.json`](file:///client/vercel.json) and replace the placeholder with your actual deployed backend URL from Step 1:

```json
{
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://YOUR_BACKEND_PROJECT.vercel.app/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

### Vercel Project Settings
| Setting | Value |
| :--- | :--- |
| **Project Name** | `applytogether` (or your chosen name) |
| **Framework Preset** | `Vite` |
| **Root Directory** | `client` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Node.js Version** | `24.x` (configured in `client/package.json` engines) |

### Frontend Environment Variables
| Variable Name | Required | Target Environment | Description & Value |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Optional | Production | Leave empty or set to `/api`. The frontend defaults to same-origin `/api` in production. |

---

## 5. Google Cloud Console Configuration

For Gmail sending and OAuth connection to work in production:

1. Go to [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services** → **Library**.
   - Search for **Gmail API** and click **Enable**.
2. Go to **APIs & Services** → **OAuth consent screen**:
   - **Publishing status**: If in **Testing** mode, navigate to **Test users** and add the Google email addresses of all testing students.
   - **Scopes**: Ensure the following 3 scopes are added:
     - `openid`
     - `.../auth/userinfo.email`
     - `https://www.googleapis.com/auth/gmail.send`
   - *Do NOT add `mail.google.com`, `gmail.readonly`, or `gmail.modify`.*
3. Go to **APIs & Services** → **Credentials** → Select your OAuth 2.0 Web Client ID:
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:5173` (local Vite)
     - `https://<frontend-project>.vercel.app` (production frontend)
   - Under **Authorized redirect URIs**, add:
     - `http://localhost:5000/api/gmail/oauth/callback` (local dev)
     - `https://<frontend-project>.vercel.app/api/gmail/oauth/callback` (production rewrite)
     - `https://<backend-project>.vercel.app/api/gmail/oauth/callback` (direct backend fallback)
4. Click **Save**.

---

## 6. Email Open Tracking & Payload Restrictions

- **Public HTTPS Domain**: Open tracking requires `PUBLIC_APP_URL` to be a valid public HTTPS origin (e.g., `https://applytogether.vercel.app`).
  - On localhost or when `PUBLIC_APP_URL` is omitted, tracking is cleanly reported as unavailable in the composer UI.
  - The unauthenticated tracking pixel (`GET /api/email-tracking/:token.gif`) responds with a 43-byte transparent GIF and strict `Cache-Control: no-store, no-cache, max-age=0` headers.
  - Already-sent untracked emails cannot have tracking added retroactively.
- **Vercel 4.5 MB Function Limit**:
  - Resumes and email draft attachments enforce a 4 MB file limit across both client and server.
  - Multipart payloads stay safely beneath Vercel's 4.5 MB serverless execution boundary.

---

## 7. Local Development Quick Reference

To run the application locally:

```bash
# Terminal 1 — Backend (Express on port 5000)
cd server
npm run dev

# Terminal 2 — Frontend (Vite on port 5173 with proxy to port 5000)
cd client
npm run dev
```

Run test suite:
```bash
cd server
node --test tests/emailTracking.test.js tests/composerEnhancements.test.js tests/emailApplication.test.js tests/gmail.test.js
```
