#!/usr/bin/env node
/**
 * CLI Entry Point — vibe-production-readiness-agent
 * All subcommands: review, init-blueprint, update-knowledge
 */

import { Command } from 'commander';
import { logger } from '../tools/logger';
import { Orchestrator } from '../agents/orchestrator';
import type { AgentConfig, AgentMode, FindingCategory, FindingSeverity } from '../types';

const program = new Command();

program
  .name('vibe-prod')
  .description('AI-powered production readiness guardian - detects architectural violations, logic defects, security leaks, and operational hygiene issues')
  .version('0.1.0');

// ============================================================================
// REVIEW command
// ============================================================================

const reviewCommand = program
  .command('review')
  .description('Review code for production readiness issues');

reviewCommand
  .option('--pr <number>', 'GitHub PR number to review')
  .option('--repo <repo>', 'GitHub repository (owner/repo)')
  .option('--diff <path>', 'Path to local diff file')
  .option('--dir <path>', 'Path to directory to review')
  .option('--blueprint <path>', 'Path to Architecture Blueprint file')
  .option('--ci', 'CI mode: exit with code 1 on BLOCKER findings', false)
  .option('--fail-on <severities...>', 'Severities that cause CI failure (default: BLOCKER)', ['BLOCKER'])
  .option('--filter <categories...>', 'Filter findings by category (ARCHITECTURE, LOGIC, SECURITY, OPERATIONAL)')
  .option('--format <format>', 'Output format: markdown, json, github-annotation, sarif', 'markdown')
  .option('--no-llm', 'Skip LLM deep path (AST-only mode)', false)
  .action(async (options) => {
    try {
      const mode = options.pr ? 'review-pr' : options.diff ? 'review-diff' : options.dir ? 'review-dir' : 'review-diff';

      const config: AgentConfig = {
        mode: mode as AgentMode,
        anthropicApiKey: options.noLlm ? undefined : process.env.ANTHROPIC_API_KEY,
        githubToken: process.env.GITHUB_TOKEN,
        githubRepo: options.repo || process.env.GITHUB_REPO,
        blueprintPath: options.blueprint,
        knowledgeBrainPath: process.env.KNOWLEDGE_BRAIN_PATH || './SECOND-KNOWLEDGE-BRAIN.md',
        diffPath: options.diff,
        directoryPath: options.dir,
        prNumber: options.pr ? parseInt(options.pr, 10) : undefined,
        failOnSeverity: options.failOn as FindingSeverity[],
        ciMode: options.ci,
        filterCategories: options.filter as FindingCategory[],
        outputFormat: options.format,
        llmModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
        logLevel: (process.env.LOG_LEVEL as AgentConfig['logLevel']) || 'info',
      };

      logger.info(`Starting review in ${mode} mode...`);

      const orchestrator = new Orchestrator(config);
      const report = await orchestrator.run();

      if (options.ci && 'status' in report) {
        const failSeverities = options.failOn || ['BLOCKER'];
        const hasFailingFinding = report.findings?.some((f: { severity: string }) =>
          failSeverities.includes(f.severity),
        );
        if (hasFailingFinding) {
          logger.error(`CI: FAIL — ${failSeverities.join(', ')} findings detected`);
          process.exit(1);
        }
      }
    } catch (error) {
      logger.error(`Error: ${(error as Error).message}`);
      process.exit(1);
    }
  });

// ============================================================================
// INIT-BLUEPRINT command
// ============================================================================

program
  .command('init-blueprint')
  .description('Generate an Architecture Blueprint from an existing project directory')
  .option('--dir <path>', 'Path to project root directory', '.')
  .option('--output <path>', 'Output path for the Blueprint file', 'ARCHITECTURE-BLUEPRINT.md')
  .action(async (options) => {
    try {
      const config: AgentConfig = {
        mode: 'init-blueprint' as AgentMode,
        knowledgeBrainPath: process.env.KNOWLEDGE_BRAIN_PATH || './SECOND-KNOWLEDGE-BRAIN.md',
        directoryPath: options.dir,
        blueprintPath: options.output,
        ciMode: false,
        outputFormat: 'markdown',
        llmModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
        logLevel: (process.env.LOG_LEVEL as AgentConfig['logLevel']) || 'info',
      };

      const orchestrator = new Orchestrator(config);
      await orchestrator.run();
    } catch (error) {
      logger.error(`Error: ${(error as Error).message}`);
      process.exit(1);
    }
  });

// ============================================================================
// UPDATE-KNOWLEDGE command
// ============================================================================

program
  .command('update-knowledge')
  .description('Crawl authoritative sources and update the knowledge base')
  .option('--sources <sources...>', 'Specific sources to crawl')
  .action(async (options) => {
    try {
      const config: AgentConfig = {
        mode: 'update-knowledge' as AgentMode,
        knowledgeBrainPath: process.env.KNOWLEDGE_BRAIN_PATH || './SECOND-KNOWLEDGE-BRAIN.md',
        anthropicApiKey: process.env.ANTHROPIC_API_KEY,
        ciMode: false,
        outputFormat: 'markdown',
        llmModel: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
        logLevel: (process.env.LOG_LEVEL as AgentConfig['logLevel']) || 'info',
      };

      logger.info('Starting knowledge update...');
      const orchestrator = new Orchestrator(config);
      const result = await orchestrator.run();

      if ('entriesAdded' in result) {
        logger.info(`Knowledge update complete: ${result.entriesAdded} entries added`);
        if (result.errors.length > 0) {
          logger.error(`Errors: ${result.errors.join('; ')}`);
        }
      }
    } catch (error) {
      logger.error(`Error: ${(error as Error).message}`);
      process.exit(1);
    }
  });

program.parse(process.argv);
