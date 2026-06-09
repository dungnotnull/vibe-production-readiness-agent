/**
 * VIOLATION 7: Synchronous I/O in request path (HIGH - OPERATIONAL)
 * Expected: sync-io-in-request-path
 */

// src/controllers/ReportController.ts
import { Router, Request, Response } from 'express';
import * as fs from 'fs';
import { execSync } from 'child_process';

const router = Router();

// VIOLATION: Synchronous file read in request handler
router.get('/reports/:id', (req: Request, res: Response) => {
  const reportPath = `/data/reports/${req.params.id}.json`;
  const data = fs.readFileSync(reportPath, 'utf-8');
  res.json(JSON.parse(data));
});

// VIOLATION: Synchronous file write in request handler
router.post('/reports', (req: Request, res: Response) => {
  const reportPath = `/data/reports/${req.body.id}.json`;
  fs.writeFileSync(reportPath, JSON.stringify(req.body));
  res.json({ status: 'saved' });
});

// VIOLATION: Synchronous command execution in request handler
router.get('/system-info', (req: Request, res: Response) => {
  const diskUsage = execSync('df -h').toString();
  const memInfo = execSync('free -m').toString();
  res.json({ diskUsage, memInfo });
});

export { router };
