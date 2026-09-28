import mongoose from 'mongoose';
import { env } from './env.js';

let cachedPromise = null;

/**
 * Connect to MongoDB and reuse the existing connection / connection promise
 * across serverless invocations to avoid reconnecting on every request.
 */
export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (cachedPromise) {
    return cachedPromise;
  }

  cachedPromise = mongoose
    .connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    })
    .then((m) => {
      console.log(`[MongoDB] Connected: ${m.connection.host}`);
      return m.connection;
    })
    .catch(async (error) => {
      cachedPromise = null;
      console.warn(`[MongoDB] Connection notice: ${error.message}`);
      if (
        env.NODE_ENV === 'development' &&
        !env.MONGODB_URI.includes('localhost') &&
        !env.MONGODB_URI.includes('127.0.0.1')
      ) {
        console.log('[MongoDB] Attempting fallback to local MongoDB (mongodb://localhost:27017/applytogether)...');
        try {
          const fallbackConn = await mongoose.connect('mongodb://localhost:27017/applytogether', {
            serverSelectionTimeoutMS: 3000,
          });
          console.log(`[MongoDB] Fallback connected: ${fallbackConn.connection.host}`);
          return fallbackConn.connection;
        } catch (fallbackErr) {
          console.warn(`[MongoDB] Fallback connection failed: ${fallbackErr.message}`);
        }
      }
      throw error;
    });

  return cachedPromise;
};

