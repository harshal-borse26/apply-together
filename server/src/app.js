import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import cookieParser from './middleware/cookieParser.js';
import authRoutes from './routes/auth.routes.js';
import groupRoutes from './routes/group.routes.js';
import opportunityRoutes from './routes/opportunity.routes.js';
import resumeRoutes from './routes/resume.routes.js';
import gmailRoutes from './routes/gmail.routes.js';
import trackingRoutes from './routes/tracking.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '../../client/dist');
const indexHtmlPath = path.join(clientDistPath, 'index.html');

const app = express();

// Trust reverse proxy (Render, Vercel, etc.)
app.set('trust proxy', 1);

// Security and utility middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://*.googleusercontent.com'],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = [
  ...env.CLIENT_URL.split(',').map((url) => url.trim().replace(/\/$/, '')),
  ...(env.PUBLIC_APP_URL ? [env.PUBLIC_APP_URL.trim().replace(/\/$/, '')] : []),
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. same-origin serverless rewrites, curl, image requests)
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/$/, '');
      if (allowedOrigins.includes(cleanOrigin) || env.NODE_ENV === 'development') {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);

if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser);

// Base health check route (available before DB connection check)
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'ApplyTogether API is running',
    timestamp: new Date().toISOString(),
  });
});

// Ensure database connection for all API routes in both local and long-running execution
app.use('/api', async (_req, _res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// Feature routes
app.use('/api/auth', authRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/groups/:groupId/opportunities', opportunityRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/gmail', gmailRoutes);
app.use('/api/email-tracking', trackingRoutes);

// Unmatched /api routes must always return the existing JSON 404, never index.html
app.use('/api', notFoundHandler);

// In production, serve the compiled React SPA build from the same origin
if (env.NODE_ENV === 'production') {
  app.use(express.static(clientDistPath));

  // Catch-all SPA route for direct navigation and refresh using Express 5 named splat syntax
  app.get('/{*splat}', (_req, res, next) => {
    if (fs.existsSync(indexHtmlPath)) {
      res.sendFile(indexHtmlPath);
    } else {
      next();
    }
  });
}

// 404 Route handler for any remaining unhandled routes
app.use(notFoundHandler);

// Centralized error handler
app.use(errorHandler);

export default app;

