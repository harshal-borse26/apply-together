import mongoose from 'mongoose';
import { env } from './env.js';

let cachedPromise = null;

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

      console.warn(`[MongoDB] Connection failed: ${error.message}`);

      const isRemoteMongoDB =
        !env.MONGODB_URI.includes('localhost') &&
        !env.MONGODB_URI.includes('127.0.0.1');

      if (env.NODE_ENV === 'development' && isRemoteMongoDB) {
        console.log(
          '[MongoDB] Trying local fallback: mongodb://localhost:27017/applytogether'
        );

        try {
          const fallback = await mongoose.connect(
            'mongodb://localhost:27017/applytogether',
            {
              serverSelectionTimeoutMS: 3000,
            }
          );

          console.log(
            `[MongoDB] Local fallback connected: ${fallback.connection.host}`
          );

          return fallback.connection;
        } catch (fallbackError) {
          console.error(
            `[MongoDB] Local fallback failed: ${fallbackError.message}`
          );
        }
      }

      throw error;
    });

  return cachedPromise;
};