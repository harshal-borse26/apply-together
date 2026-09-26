import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';

const startServer = async () => {
  // Connect to database
  await connectDB();

  // Start Express listener
  const server = app.listen(env.PORT, () => {
    console.log(`[ApplyTogether Server] Running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`);
    console.log(`[ApplyTogether Server] Health check available at http://localhost:${env.PORT}/api/health`);
  });

  // Graceful shutdown handling
  const shutdown = () => {
    console.log('[ApplyTogether Server] Shutting down gracefully...');
    server.close(() => {
      console.log('[ApplyTogether Server] Process terminated.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

startServer();
