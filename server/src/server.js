import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';

const startServer = async () => {
  // Listen on process.env.PORT, falling back to 5000 only locally, and bind to 0.0.0.0
  const port = Number(process.env.PORT) || env.PORT || 5000;
  const host = '0.0.0.0';

  // Start Express listener
  const server = app.listen(port, host, () => {
    console.log(`[ApplyTogether Server] Running in ${env.NODE_ENV} mode on http://${host}:${port}`);
    console.log(`[ApplyTogether Server] Health check available at http://${host}:${port}/api/health`);
  });

  // Connect to database (with connection reuse across requests)
  try {
    await connectDB();
  } catch (err) {
    console.error(`[ApplyTogether Server] Initial database connection notice: ${err.message}`);
  }

  // Graceful shutdown handling
  const shutdown = (signal) => {
    console.log(`[ApplyTogether Server] Received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      console.log('[ApplyTogether Server] Process terminated.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

startServer();
