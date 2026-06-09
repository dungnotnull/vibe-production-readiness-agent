/**
 * VIOLATION 6: CORS wildcard + debug routes in production (HIGH - SECURITY/OPERATIONAL)
 * Expected: cors-wildcard-production, debug-route-exposed
 */

// src/app.ts
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import logger from 'morgan';

const app = express();

// VIOLATION: CORS wildcard in production
app.use(cors({ origin: '*' }));

app.use(express.json());
app.use(helmet());
app.use(logger('dev'));

// VIOLATION: Debug routes exposed in production
app.get('/debug', (req, res) => {
  res.json({
    env: process.env,
    memory: process.memoryUsage(),
    uptime: process.uptime(),
  });
});

app.get('/__dev__/reset-db', (req, res) => {
  // Reset database — extremely dangerous in production
  res.json({ reset: true });
});

// VIOLATION: No rate limiting on login endpoint
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  // No rate limiting here — brute force possible
  const user = await authenticate(username, password);
  if (user) {
    res.json({ token: generateToken(user) });
  } else {
    res.status(401).json({ error: 'Invalid credentials' });
  }
});

async function authenticate(u: string, p: string) { return { id: 1 }; }
function generateToken(u: any) { return 'token'; }

export { app };
