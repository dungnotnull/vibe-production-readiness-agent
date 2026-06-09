/**
 * CLEAN 5: Proper server setup — noise filter, body limit, graceful shutdown, timeout
 */

// src/server.ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { logger } from './utils/logger';
import { errorHandler } from './controllers/UserController';

const app = express();

// Security middleware
app.use(helmet());

// CORS properly configured (not wildcard)
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
}));

// Noise filter BEFORE logger
app.use((req, res, next) => {
  if (req.url.match(/\.(ico|png|jpg|css|js|woff|woff2)$/) || req.url === '/robots.txt') {
    return res.status(204).end();
  }
  next();
});

// Logger after noise filter
app.use((req, res, next) => {
  logger.info({ method: req.method, path: req.path, status: res.statusCode });
  next();
});

// Body size limit
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Routes would be registered here...

// Error handler (last middleware)
app.use(errorHandler);

const server = app.listen(3000, () => {
  logger.info('Server started on port 3000');
});

// Request timeout
server.setTimeout(30000);

// Graceful shutdown
const shutdown = () => {
  logger.info('Shutting down gracefully...');
  server.close(() => {
    logger.info('All connections closed');
    process.exit(0);
  });
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export { app, server };
