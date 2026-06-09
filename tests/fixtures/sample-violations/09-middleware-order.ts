/**
 * VIOLATION 9: Middleware order — logger before noise filter (MEDIUM - OPERATIONAL)
 * Expected: favicon-noise-filter
 */

// src/server.ts
import express from 'express';
import morgan from 'morgan';

const app = express();

// VIOLATION: Logger registered BEFORE noise filter
// favicon.ico, robots.txt, static assets will all be logged
app.use(morgan('combined'));

// Noise filter should come BEFORE logger, but it's registered after
app.use((req, res, next) => {
  if (req.url.match(/\.(ico|png|jpg|css|js|woff|woff2)$/) || req.url === '/robots.txt') {
    return res.status(204).end();
  }
  next();
});

// Missing body size limit
app.use(express.json()); // No limit specified — allows arbitrarily large payloads

// No request timeout
app.listen(3000, () => {
  console.log('Server started on port 3000');
});

// No graceful shutdown handler
export { app };
