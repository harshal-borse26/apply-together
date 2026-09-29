import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables: check process.cwd() first, then server/.env
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Backwards compatibility & normalization: accept legacy names and strip accidental prefixes.
if (!process.env.MONGODB_URI) {
  if (process.env.MONGO_URI) {
    process.env.MONGODB_URI = process.env.MONGO_URI;
  } else if (process.env.MONGO_DB) {
    process.env.MONGODB_URI = process.env.MONGO_DB;
  }
}
if (process.env.MONGODB_URI && /^MONGO_DB=/i.test(process.env.MONGODB_URI)) {
  process.env.MONGODB_URI = process.env.MONGODB_URI.replace(/^MONGO_DB=/i, '').trim();
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CLIENT_URL: z.string().min(1).default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/applytogether'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required and must not be empty'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  // Cloudinary is optional: the server must stay bootable without it and the
  // resume endpoints answer with a 503 configuration error instead of crashing.
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  // Gmail OAuth (Phase 7) – all optional. Missing values return 503 from Gmail
  // endpoints and the rest of the application keeps running.
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_REDIRECT_URI: z.string().optional().default(''),
  // Must be exactly 64 hex characters (32 bytes) when provided.
  GOOGLE_TOKEN_ENCRYPTION_KEY: z
    .string()
    .optional()
    .default('')
    .refine(
      (v) => v === '' || /^[0-9a-fA-F]{64}$/.test(v),
      'GOOGLE_TOKEN_ENCRYPTION_KEY must be exactly 64 hexadecimal characters or empty'
    ),
  // Public application URL for open-tracking pixel generation (Phase 9)
  PUBLIC_APP_URL: z.string().optional().default(''),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('[Env] Invalid environment configuration:');
  for (const issue of parsedEnv.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsedEnv.data;
