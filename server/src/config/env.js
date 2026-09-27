import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

// Backwards compatibility: accept the legacy MONGO_URI name as well.
if (!process.env.MONGODB_URI && process.env.MONGO_URI) {
  process.env.MONGODB_URI = process.env.MONGO_URI;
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
