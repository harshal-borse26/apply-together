# ApplyTogether

A private collaborative internship and job application platform designed for student groups to track opportunities, share application insights, and navigate career recruitment together.

## Tech Stack

### Frontend (`client/`)
- **Runtime / Bundler:** Node.js 24 LTS, Vite 8.3.1
- **UI Framework:** React 19.3
- **Routing:** React Router DOM 7.18.4
- **HTTP Client:** Axios 1.20.x
- **Module System:** ES Modules (ESM)

### Backend (`server/`)
- **Runtime:** Node.js 24 LTS
- **Framework:** Express 5.2.1
- **Database / ODM:** MongoDB + Mongoose 8.24.x
- **Authentication & Security:** JSON Web Token (JWT) 9.0.3, bcrypt 6.0.0, Helmet 8.3.0, CORS 2.8.6
- **Schema Validation:** Zod 4.6.5
- **Media & Storage (Planned):** Cloudinary 2.11.0 *(No AWS / S3)*
- **Email Service (Planned):** Nodemailer 10.0.10 with Gmail OAuth2
- **Logging & Config:** Morgan 1.12.1, dotenv 18.0.3
- **Module System:** ES Modules (ESM)

---

## Project Structure

```text
apply-together/
│
├── client/                     # Frontend React + Vite application
│   ├── public/                 # Static assets
│   ├── src/
│   │   ├── assets/             # Images, icons, static resources
│   │   ├── components/         # Reusable components
│   │   │   ├── common/         # Shared global components
│   │   │   └── ui/             # Primitive UI components
│   │   ├── context/            # Global React contexts
│   │   ├── hooks/              # Custom React hooks
│   │   ├── layouts/            # Page layouts and wrappers
│   │   ├── pages/              # Routed pages
│   │   │   ├── auth/           # Login, registration, recovery
│   │   │   ├── dashboard/      # Main group and personal dashboard
│   │   │   ├── opportunities/  # Job/internship postings
│   │   │   ├── applications/   # Application tracking boards
│   │   │   ├── members/        # Group member directory & activity
│   │   │   └── settings/       # Profile and workspace preferences
│   │   ├── routes/             # App routing configuration
│   │   ├── services/           # API integration and HTTP client
│   │   ├── utils/              # Helper functions and constants
│   │   ├── App.jsx             # Root application component
│   │   ├── main.jsx            # React DOM entry point
│   │   └── index.css           # Base styles and theme variables
│   ├── .env.example            # Client environment template
│   ├── index.html              # HTML entry template
│   ├── package.json            # Client dependencies and scripts
│   └── vite.config.js          # Vite configuration
│
├── server/                     # Backend Express REST API
│   ├── src/
│   │   ├── config/             # Database and environment configurations
│   │   │   ├── db.js           # Mongoose MongoDB connection
│   │   │   └── env.js          # Centralized environment variables
│   │   ├── controllers/        # Request handling and response dispatching
│   │   ├── middleware/         # Auth, validation, and error middlewares
│   │   ├── models/             # Mongoose database schemas
│   │   ├── routes/             # Express API route declarations
│   │   ├── services/           # Business logic and external service integrations
│   │   │   ├── email.service.js      # Nodemailer placeholder (future phase)
│   │   │   └── cloudinary.service.js # Cloudinary placeholder (future phase)
│   │   ├── validators/         # Zod request validation schemas
│   │   ├── utils/              # Utility functions and standard responses
│   │   ├── app.js              # Express app initialization and middleware configuration
│   │   └── server.js           # Server bootstrap and port listening
│   ├── .env.example            # Server environment template
│   ├── .gitignore              # Server-specific ignore rules
│   └── package.json            # Server dependencies and scripts
│
├── README.md                   # Project overview and documentation
└── .gitignore                  # Root git exclusion rules
```

---

## Current Development Phase

> **Phase 7: Secure Gmail Account Integration** ✅
>
> Each student connects their own Gmail account through Google OAuth2.
> Stored refresh tokens are encrypted with AES-256-GCM. The authorization
> is prepared for future group application sending.
> **Email sending is NOT implemented in this phase.**

---

## Gmail OAuth2 Setup (Phase 7)

### Google Cloud Setup

1. **Enable Gmail API**
   - Go to [Google Cloud Console → APIs & Services → Library](https://console.cloud.google.com/apis/library)
   - Search for **Gmail API** and click **Enable**

2. **Create OAuth Credentials**
   - Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - Add to **Authorized redirect URIs** (must match EXACTLY):
     ```
     http://localhost:5000/api/gmail/oauth/callback
     ```
   - Copy the **Client ID** and **Client Secret**

3. **Configure OAuth Consent Screen**
   - Go to **APIs & Services → OAuth consent screen**
   - User Type: **External** (for testing with friends)
   - Fill in App name, support email, developer email
   - Add scopes: `openid`, `email`, `https://www.googleapis.com/auth/gmail.send`
   - **⚠️ gmail.send is a sensitive scope** — Google will display a warning
   - Under **Test users**, add each friend's Google email address

4. **⚠️ Refresh Token Expiry in Testing Mode**
   When the app is in **Testing** status on the OAuth consent screen, Google
   refresh tokens expire after **7 days**. Users must re-authorize after this.
   This is a Google policy for unverified apps — it does not apply once you
   complete OAuth verification for public use.

5. **OAuth Verification (Public Use)**
   - `gmail.send` is a **sensitive scope** and requires Google verification for
     public use with more than 100 users.
   - For a private prototype (small group of test users), verification is not
     required as long as all users are added as test users.
   - **Do NOT use `mail.google.com` scope** as an alternative — it is a
     "restricted" scope requiring a security review and is far broader than needed.

### Server Environment Variables

```bash
# server/.env

# Gmail / Google OAuth
GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/gmail/oauth/callback

# Generate a new encryption key (never reuse between environments):
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
GOOGLE_TOKEN_ENCRYPTION_KEY=64_hex_characters_here
```

> **Never commit real credentials to git.** The `.env` file is already in `.gitignore`.

### What is stored

| Data | Storage |
|------|---------|
| Refresh token | AES-256-GCM encrypted in MongoDB (`GmailConnection`) |
| Access token | Never stored (short-lived, discarded after use) |
| Authorization code | Never stored (consumed once, then discarded) |
| State / Nonce | SHA-256 hashes only (raw values never persisted) |
| PKCE verifier | AES-256-GCM encrypted during OAuth transaction |

---

## Getting Started

### Prerequisites
- Node.js 24 LTS (`v24.x`)
- npm (`10.x` or `11.x`)

### Setup Instructions

1. **Install Client Dependencies:**
   ```bash
   cd client
   npm install
   ```

2. **Install Server Dependencies:**
   ```bash
   cd server
   npm install
   ```

3. **Configure environment:**
   ```bash
   cp server/.env.example server/.env
   # Edit server/.env with your MongoDB URI, JWT secret, Cloudinary,
   # and Google OAuth credentials (see Gmail OAuth2 Setup above)
   ```

4. **Start the Frontend Development Server:**
   ```bash
   cd client
   npm run dev
   ```

5. **Start the Backend API Server:**
   ```bash
   cd server
   npm run dev
   # or for standard execution:
   npm start
   ```

### Running Phase 7 Tests

```bash
cd server
node --test tests/gmail.test.js
```

> Tests use mocked Google API calls. Real OAuth flow requires valid credentials.
