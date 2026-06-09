import { logger } from '../tools/logger';
/**
 * Webhook Server — Express HTTP server for GitHub App webhook integration
 * Receives PR events and triggers review automatically
 */

import * as http from 'http';
import express from 'express';
import { createHmac } from 'crypto';
import { Orchestrator } from '../agents/orchestrator';
import type { AgentConfig, AgentMode } from '../types';

export interface WebhookConfig {
  port: number;
  webhookSecret: string;
  anthropicApiKey?: string;
  githubToken?: string;
  githubRepo?: string;
  blueprintPath?: string;
  knowledgeBrainPath: string;
}

export class WebhookServer {
  private app: express.Application;
  private server: http.Server | null = null;
  private config: WebhookConfig;

  constructor(config: WebhookConfig) {
    this.config = config;
    this.app = express();
    this.app.use(express.json({ limit: '1mb' }));
    this.setupRoutes();
  }

  private setupRoutes(): void {
    // Health check (lightweight, no DB query)
    this.app.get('/health/live', (_req: express.Request, res: express.Response) => {
      res.status(200).json({ status: 'alive', ts: new Date().toISOString() });
    });

    // Readiness check
    this.app.get('/health/ready', (_req: express.Request, res: express.Response) => {
      const checks: Record<string, boolean> = {
        llm: !!this.config.anthropicApiKey,
        github: !!this.config.githubToken,
      };
      const allReady = Object.values(checks).every(Boolean);
      res.status(allReady ? 200 : 503).json({ status: allReady ? 'ready' : 'degraded', checks });
    });

    // GitHub webhook endpoint
    this.app.post('/webhook', async (req: express.Request, res: express.Response) => {
      if (!this.verifySignature(req)) {
        res.status(401).json({ error: { code: 'INVALID_SIGNATURE', message: 'Webhook signature verification failed' } });
        return;
      }

      const { action, pull_request, repository } = req.body;
      if (!pull_request || !['opened', 'synchronize', 'reopened'].includes(action)) {
        res.status(200).json({ message: 'Event ignored' });
        return;
      }

      // Accept immediately, process in background
      res.status(202).json({ message: 'Review queued', prNumber: pull_request.number });

      this.runReview(
        repository.owner.login,
        repository.name,
        pull_request.number,
      ).catch((err: Error) => {
        logger.error(`[WebhookServer] Review failed: ${err.message}`);
      });
    });
  }

  private verifySignature(req: express.Request): boolean {
    if (!this.config.webhookSecret) return true;

    const signature = req.headers['x-hub-signature-256'] as string;
    if (!signature) return false;

    const payload = JSON.stringify(req.body);
    const expected = `sha256=${createHmac('sha256', this.config.webhookSecret).update(payload).digest('hex')}`;

    // Constant-time comparison
    if (signature.length !== expected.length) return false;
    let result = 0;
    for (let i = 0; i < signature.length; i++) {
      result |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    return result === 0;
  }

  private async runReview(owner: string, repo: string, prNumber: number): Promise<void> {
    const config: AgentConfig = {
      mode: 'review-pr' as AgentMode,
      anthropicApiKey: this.config.anthropicApiKey,
      githubToken: this.config.githubToken,
      githubRepo: `${owner}/${repo}`,
      blueprintPath: this.config.blueprintPath,
      knowledgeBrainPath: this.config.knowledgeBrainPath,
      prNumber,
      ciMode: false,
      outputFormat: 'markdown',
      llmModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
      logLevel: (process.env.LOG_LEVEL as AgentConfig['logLevel']) || 'info',
    };

    const orchestrator = new Orchestrator(config);
    const report = await orchestrator.run();

    if ('status' in report) {
      logger.info(`[WebhookServer] Review complete for ${owner}/${repo}#${prNumber}: ${report.status}`);
    }
  }

  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.server = this.app.listen(this.config.port, () => {
        logger.info(`[WebhookServer] Listening on port ${this.config.port}`);
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => resolve());
      } else {
        resolve();
      }
    });
  }
}
