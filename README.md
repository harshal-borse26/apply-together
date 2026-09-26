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

> **Phase 1: Project Foundation & Architecture Initialization**
>
> In this initial phase, the professional folder hierarchy, ES Module configurations, core dependencies, and health check endpoints are established.
> 
> **Important Notes:**
> - Application business logic, database models, and UI features are not yet implemented.
> - Authentication and Gmail OAuth2 will be integrated in subsequent phases.
> - Cloudinary media management and Nodemailer email delivery are configured as placeholders and will be implemented in future milestones.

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

3. **Start the Frontend Development Server:**
   ```bash
   cd client
   npm run dev
   ```

4. **Start the Backend API Server:**
   ```bash
   cd server
   npm run dev
   # or for standard execution:
   npm start
   ```
