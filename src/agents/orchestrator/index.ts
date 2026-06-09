/**
 * Orchestrator — Main agent loop (ReAct pattern)
 * Coordinates all scanners, LLM calls, and report generation
 */

import * as fs from 'fs';
import * as path from 'path';
import { BlueprintParser } from '../blueprint-parser';
import { BlueprintAutoDetector } from '../blueprint-parser/auto-detect';
import { ImportGraphBuilder } from '../import-graph-builder';
import { LayerViolationDetector } from '../layer-violation-detector';
import { SecurityScanner } from '../security-scanner';
import { LogicDefectScanner } from '../logic-defect-scanner';
import { OperationalScanner } from '../operational-scanner';
import { PrDiffParser } from '../pr-diff-parser';
import { ReportGenerator } from '../report-generator';
import { KnowledgeUpdater } from '../knowledge-updater';
import { LlmClient } from '../../tools/llm-client';
import { GitHubClient } from '../../tools/github-client';
import { logger } from '../../tools/logger';
import type {
  AgentConfig,
  AgentState,
  AgentStep,
  ParsedBlueprint,
  PrDiff,
  PrMetadata,
  Finding,
  LayerName,
  ReviewReport,
} from '../../types';

export class Orchestrator {
  private state: AgentState;
  private blueprintParser: BlueprintParser;
  private autoDetector: BlueprintAutoDetector;
  private importGraphBuilder: ImportGraphBuilder;
  private layerViolationDetector: LayerViolationDetector;
  private securityScanner: SecurityScanner;
  private logicScanner: LogicDefectScanner;
  private operationalScanner: OperationalScanner;
  private diffParser: PrDiffParser;
  private reportGenerator: ReportGenerator;
  private knowledgeUpdater: KnowledgeUpdater;
  private llmClient: LlmClient;
  private githubClient: GitHubClient;

  constructor(config: AgentConfig) {
    this.state = this.initializeState(config);
    this.blueprintParser = new BlueprintParser();
    this.autoDetector = new BlueprintAutoDetector();
    this.importGraphBuilder = new ImportGraphBuilder();
    this.layerViolationDetector = new LayerViolationDetector();
    this.securityScanner = new SecurityScanner();
    this.logicScanner = new LogicDefectScanner();
    this.operationalScanner = new OperationalScanner();
    this.diffParser = new PrDiffParser();
    this.reportGenerator = new ReportGenerator();
    this.llmClient = new LlmClient(config.anthropicApiKey, config.llmModel);
    this.githubClient = new GitHubClient(config.githubToken, config.githubRepo);
    this.knowledgeUpdater = new KnowledgeUpdater(this.llmClient, config.knowledgeBrainPath);
  }

  /**
   * Initialize agent state
   */
  private initializeState(config: AgentConfig): AgentState {
    return {
      currentStep: 'OBSERVE',
      config,
      fastPathFindings: [],
      deepPathFindings: [],
      aggregatedFindings: [],
      llmUsage: {
        totalCalls: 0,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalCostEstimate: 0,
        callsByType: {
          'architecture-deep-dive': 0,
          'logic-review': 0,
          'security-review': 0,
          'fix-generation': 0,
          'pr-summary': 0,
        },
      },
      errors: [],
    };
  }

  /**
   * Run the full agent loop
   */
  async run(): Promise<ReviewReport | { entriesAdded: number; errors: string[] }> {
    switch (this.state.config.mode) {
      case 'review-pr':
      case 'review-diff':
      case 'review-dir':
        return this.runReview();
      case 'update-knowledge':
        return this.runKnowledgeUpdate();
      case 'init-blueprint':
        return this.runInitBlueprint();
    }
  }

  /**
   * Main review loop (ReAct pattern)
   */
  private async runReview(): Promise<ReviewReport> {
    try {
      // OBSERVE: Gather inputs
      this.state.currentStep = 'OBSERVE';
      await this.observe();

      // THINK: Plan analysis
      this.state.currentStep = 'THINK';
      this.think();

      // ACT (Fast Path): AST + Rules
      this.state.currentStep = 'ACT_FAST';
      this.actFastPath();

      // ACT (Deep Path): LLM-assisted analysis (only if LLM is available)
      this.state.currentStep = 'ACT_DEEP';
      if (this.llmClient.isAvailable()) {
        await this.actDeepPath();
      }

      // REPORT: Generate findings report
      this.state.currentStep = 'REPORT';
      return this.report();
    } catch (error) {
      this.state.errors.push(`Agent error: ${(error as Error).message}`);
      // Generate a partial report with whatever findings we have
      return this.report();
    }
  }

  // ========================================================================
  // OBSERVE: Gather all inputs
  // ========================================================================

  private async observe(): Promise<void> {
    // 1. Load or detect Blueprint
    if (this.state.config.blueprintPath && fs.existsSync(this.state.config.blueprintPath)) {
      this.state.blueprint = this.blueprintParser.parseFile(this.state.config.blueprintPath);
    } else {
      // Try to find ARCHITECTURE-BLUEPRINT.md in the project root
      const defaultBlueprintPath = path.resolve('ARCHITECTURE-BLUEPRINT.md');
      if (fs.existsSync(defaultBlueprintPath)) {
        this.state.blueprint = this.blueprintParser.parseFile(defaultBlueprintPath);
      } else {
        // Auto-detect from directory structure
        const dirPath = this.state.config.directoryPath || '.';
        const detection = this.autoDetector.detect(dirPath);
        logger.info(
          `[Orchestrator] No Blueprint found. Auto-detected: ${detection.detectedStyle} (confidence: ${detection.confidence})`,
        );
        this.state.blueprint = this.autoDetector.generateBlueprint(detection, dirPath);
      }
    }

    // 2. Fetch PR diff or parse local diff
    if (this.state.config.mode === 'review-pr' && this.state.config.prNumber) {
      const repoInfo = this.githubClient.getDefaultRepo();
      if (repoInfo && this.githubClient.isAvailable()) {
        const { diff, metadata } = await this.diffParser.fetchFromGitHub(
          repoInfo.owner,
          repoInfo.repo,
          this.state.config.prNumber,
        );
        this.state.prDiff = diff;
        this.state.prMetadata = metadata;

        // Enrich with full content
        this.state.prDiff = await this.diffParser.enrichWithFullContent(
          diff,
          repoInfo.owner,
          repoInfo.repo,
          metadata.headBranch,
        );
      }
    } else if (this.state.config.mode === 'review-diff' && this.state.config.diffPath) {
      this.state.prDiff = this.diffParser.parseDiffFile(this.state.config.diffPath);
    } else if (this.state.config.mode === 'review-dir' && this.state.config.directoryPath) {
      this.state.prDiff = this.diffParser.scanDirectory(this.state.config.directoryPath);
    }

    // 3. Assign layers to changed files
    if (this.state.prDiff && this.state.blueprint) {
      for (const file of this.state.prDiff.changedFiles) {
        file.layer = this.blueprintParser.resolveFileToLayer(file.path, this.state.blueprint) || undefined;
      }
    }
  }

  // ========================================================================
  // THINK: Plan the analysis
  // ========================================================================

  private think(): void {
    if (!this.state.prDiff || !this.state.blueprint) {
      this.state.errors.push('Missing PR diff or Blueprint — cannot proceed with analysis.');
      return;
    }

    const { changedFiles } = this.state.prDiff;
    logger.info(
      `[Orchestrator] THINK: ${changedFiles.length} files to analyze, ` +
        `${new Set(changedFiles.map((f) => f.layer).filter(Boolean)).size} layers affected`,
    );
  }

  // ========================================================================
  // ACT (Fast Path): AST + Rules — always runs
  // ========================================================================

  private actFastPath(): void {
    if (!this.state.prDiff || !this.state.blueprint) return;

    const { changedFiles } = this.state.prDiff;
    const blueprint = this.state.blueprint;

    // 1. Build import graph
    const importGraph = this.importGraphBuilder.buildGraph(changedFiles, '.');
    this.state.importGraph = importGraph;

    // 2. Build file→layer map
    const fileLayerMap = new Map<string, LayerName | null>();
    for (const file of changedFiles) {
      fileLayerMap.set(file.path, file.layer || null);
      // Also add resolved paths
    }

    // 3. Detect layer violations
    const layerFindings = this.layerViolationDetector.detect(importGraph, blueprint, fileLayerMap);
    this.state.fastPathFindings.push(...layerFindings);

    // 4. Run security scanner
    const securityFindings = this.securityScanner.scan(changedFiles);
    this.state.fastPathFindings.push(...securityFindings);

    // 5. Run logic defect scanner
    const logicFindings = this.logicScanner.scan(changedFiles);
    this.state.fastPathFindings.push(...logicFindings);

    // Python logic defects
    const pythonLogicFindings = this.logicScanner.scanPython(changedFiles);
    this.state.fastPathFindings.push(...pythonLogicFindings);

    // 6. Run operational scanner
    const operationalFindings = this.operationalScanner.scan(changedFiles);
    this.state.fastPathFindings.push(...operationalFindings);

    // 7. Apply # vibe-ignore suppressions
    this.state.fastPathFindings = this.applySuppressions(changedFiles, this.state.fastPathFindings);

    logger.info(
      `[Orchestrator] Fast Path: ${this.state.fastPathFindings.length} findings ` +
        `(${this.state.fastPathFindings.filter((f) => f.severity === 'BLOCKER').length} BLOCKER)`,
    );
  }

  // ========================================================================
  // ACT (Deep Path): LLM-assisted analysis
  // ========================================================================

  private async actDeepPath(): Promise<void> {
    if (!this.state.prDiff || !this.state.blueprint) return;

    const { changedFiles } = this.state.prDiff;
    const blueprint = this.state.blueprint;

    // Determine which files need LLM review
    const filesNeedingDeepReview = changedFiles.filter((file) => {
      // Files in Domain/Application layer always get deep review
      const layer = file.layer?.toLowerCase() || '';
      if (layer.includes('domain') || layer.includes('entities') || layer.includes('application') || layer.includes('use-cases')) {
        return true;
      }
      // Files with MEDIUM+ fast-path findings
      const hasMediumPlusFinding = this.state.fastPathFindings.some(
        (f) => f.file === file.path && (f.severity === 'BLOCKER' || f.severity === 'HIGH' || f.severity === 'MEDIUM'),
      );
      return hasMediumPlusFinding;
    });

    // Limit LLM calls based on PR size
    const maxLlmFiles = Math.min(filesNeedingDeepReview.length, 15);

    for (let i = 0; i < maxLlmFiles; i++) {
      const file = filesNeedingDeepReview[i];
      if (!file.fullContent) continue;

      try {
        // Architecture deep-dive for Domain/Application files
        const layer = file.layer?.toLowerCase() || '';
        if (layer.includes('domain') || layer.includes('entities') || layer.includes('application')) {
          const result = await this.llmDeepArchitectureReview(file, blueprint);
          this.state.deepPathFindings.push(...result.findings);
        }

        // Logic review for files with AST flags
        if (this.state.fastPathFindings.some((f) => f.file === file.path && f.category === 'LOGIC')) {
          const result = await this.llmLogicReview(file, blueprint);
          this.state.deepPathFindings.push(...result.findings);
        }
      } catch (error) {
        this.state.errors.push(
          `LLM review failed for ${file.path}: ${(error as Error).message}`,
        );
      }
    }

    // Generate fixes for BLOCKER findings
    const blockers = [...this.state.fastPathFindings, ...this.state.deepPathFindings].filter(
      (f) => f.severity === 'BLOCKER' && !f.fix,
    );

    if (blockers.length > 0) {
      try {
        await this.llmGenerateFixes(blockers, blueprint);
      } catch (error) {
        this.state.errors.push(`Fix generation failed: ${(error as Error).message}`);
      }
    }

    logger.info(
      `[Orchestrator] Deep Path: ${this.state.deepPathFindings.length} additional findings`,
    );
  }

  /**
   * LLM-assisted architecture deep-dive
   */
  private async llmDeepArchitectureReview(file: { path: string; fullContent?: string; layer?: string },
    blueprint: ParsedBlueprint,
  ): Promise<{ findings: Finding[] }> {
    const systemPrompt = this.buildArchitectureSystemPrompt(blueprint);
    const userPrompt = this.buildFileReviewPrompt(file, 'architecture');

    const result = await this.llmClient.call(systemPrompt, userPrompt, 'architecture-deep-dive');
    this.updateLlmUsage(result.inputTokens, result.outputTokens, result.costEstimate, 'architecture-deep-dive');

    return { findings: result.findings };
  }

  /**
   * LLM-assisted logic review
   */
  private async llmLogicReview(file: { path: string; fullContent?: string; layer?: string },
    blueprint: ParsedBlueprint,
  ): Promise<{ findings: Finding[] }> {
    const systemPrompt = this.buildLogicSystemPrompt(blueprint);
    const userPrompt = this.buildFileReviewPrompt(file, 'logic');

    const result = await this.llmClient.call(systemPrompt, userPrompt, 'logic-review');
    this.updateLlmUsage(result.inputTokens, result.outputTokens, result.costEstimate, 'logic-review');

    return { findings: result.findings };
  }

  /**
   * LLM fix generation for BLOCKER findings
   */
  private async llmGenerateFixes(blockers: Finding[], blueprint: ParsedBlueprint): Promise<void> {
    const systemPrompt = `You are a Staff Engineer generating code fixes for production readiness issues.
Project Architecture Blueprint:
${JSON.stringify(blueprint.layers.keys(), null, 2)}

For each finding, provide a ready-to-apply code fix.`;

    const userPrompt = `Generate fixes for these BLOCKER findings:

${blockers.map((f) => `- File: ${f.file}:${f.line}\n  Finding: ${f.finding}\n  Rule: ${f.ruleId}`).join('\n\n')}

Output as JSON array with objects: { id, fix (code string) }`;

    const result = await this.llmClient.call(systemPrompt, userPrompt, 'fix-generation');
    this.updateLlmUsage(result.inputTokens, result.outputTokens, result.costEstimate, 'fix-generation');

    // Apply generated fixes to findings
    for (const fixFinding of result.findings) {
      const existing = blockers.find((f) => f.id === fixFinding.id);
      if (existing && fixFinding.fix) {
        existing.fix = fixFinding.fix;
      }
    }
  }

  // ========================================================================
  // REPORT: Generate and output the review report
  // ========================================================================

  private report(): ReviewReport {
    // Aggregate and deduplicate findings
    this.state.aggregatedFindings = this.aggregateFindings(
      this.state.fastPathFindings,
      this.state.deepPathFindings,
    );

    // Apply category filters
    if (this.state.config.filterCategories) {
      this.state.aggregatedFindings = this.state.aggregatedFindings.filter((f) =>
        this.state.config.filterCategories!.includes(f.category),
      );
    }

    // Search for relevant knowledge entries
    const knowledgeEntries = this.findRelevantKnowledge(this.state.aggregatedFindings);

    // Generate report
    const report = this.reportGenerator.generateReport(
      this.state.aggregatedFindings,
      this.state.prMetadata,
      this.state.blueprint?.name,
      knowledgeEntries,
    );

    this.state.report = report;

    // Post to GitHub if available
    if (
      this.state.config.mode === 'review-pr' &&
      this.state.config.prNumber &&
      this.githubClient.isAvailable()
    ) {
      this.postGithubReview(report).catch((err) => {
        this.state.errors.push(`GitHub review post failed: ${err.message}`);
      });
    }

    // CI mode: check fail-on severity
    if (this.state.config.ciMode) {
      const failSeverities = this.state.config.failOnSeverity || ['BLOCKER'];
      const shouldFail = report.findings.some((f) =>
        failSeverities.includes(f.severity),
      );
      if (shouldFail) {
        console.error(`[Orchestrator] CI: FAIL — ${failSeverities.join(', ')} findings detected`);
      }
    }

    // Output report
    this.outputReport(report);

    return report;
  }

  // ========================================================================
  // Knowledge Update Mode
  // ========================================================================

  private async runKnowledgeUpdate(): Promise<{ entriesAdded: number; errors: string[] }> {
    return this.knowledgeUpdater.update();
  }

  // ========================================================================
  // Init Blueprint Mode
  // ========================================================================

  private async runInitBlueprint(): Promise<ReviewReport> {
    const dirPath = this.state.config.directoryPath || '.';
    const detection = this.autoDetector.detect(dirPath);

    logger.info(`[Orchestrator] Detected: ${detection.detectedStyle} (${detection.framework})`);
    logger.info(`[Orchestrator] Confidence: ${detection.confidence}`);
    logger.info(`[Orchestrator] Layers: ${[...detection.detectedLayers.keys()].join(', ')}`);

    const blueprint = this.autoDetector.generateBlueprint(detection, dirPath);

    // Save the blueprint
    const outputPath = path.resolve('ARCHITECTURE-BLUEPRINT.md');
    const blueprintContent = this.generateBlueprintMarkdown(blueprint, detection);
    fs.writeFileSync(outputPath, blueprintContent, 'utf-8');

    logger.info(`[Orchestrator] Blueprint generated: ${outputPath}`);

    // Return a report showing what was generated
    return this.reportGenerator.generateReport([], undefined, blueprint.name);
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private aggregateFindings(fastPath: Finding[], deepPath: Finding[]): Finding[] {
    const all = [...fastPath, ...deepPath];

    // Deduplicate: same file + line + ruleId = one finding
    const seen = new Set<string>();
    return all.filter((f) => {
      const key = `${f.file}:${f.line}:${f.ruleId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private applySuppressions(files: { path: string; fullContent?: string }[], findings: Finding[]): Finding[] {
    return findings.map((finding) => {
      const file = files.find((f) => f.path === finding.file);
      if (!file?.fullContent) return finding;

      // Check for # vibe-ignore: [rule-id] or // vibe-ignore: [rule-id]
      const lines = file.fullContent.split('\n');
      const lineIndex = (finding.line || 1) - 1;
      if (lineIndex < lines.length) {
        const line = lines[lineIndex];
        const prevLine = lineIndex > 0 ? lines[lineIndex - 1] : '';
        const suppressMatch = (line + ' ' + prevLine).match(
          /vibe-ignore:\s*\[([^\]]+)\]/,
        );
        if (suppressMatch) {
          const suppressedRules = suppressMatch[1].split(',').map((s) => s.trim());
          if (suppressedRules.includes(finding.ruleId) || suppressedRules.includes('*')) {
            return {
              ...finding,
              suppressed: true,
              suppressionReason: `Suppressed by vibe-ignore: [${finding.ruleId}]`,
            };
          }
        }
      }

      return finding;
    });
  }

  private findRelevantKnowledge(findings: Finding[]): string[] {
    const entries = new Set<string>();
    for (const f of findings) {
      if (f.reference) {
        entries.add(f.reference);
      }
    }
    return [...entries];
  }

  private async postGithubReview(report: ReviewReport): Promise<void> {
    if (!this.state.config.prNumber || !this.githubClient.isAvailable()) return;

    const repoInfo = this.githubClient.getDefaultRepo();
    if (!repoInfo) return;

    const event: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT' =
      report.status === 'BLOCKED' ? 'REQUEST_CHANGES' : report.status === 'APPROVED' ? 'APPROVE' : 'COMMENT';

    const comments = this.reportGenerator.generateGitHubComments(report);

    await this.githubClient.postPrReview(
      repoInfo.owner,
      repoInfo.repo,
      this.state.config.prNumber,
      report.markdown,
      event,
      comments,
    );
  }

  private outputReport(report: ReviewReport): void {
    // Report output goes to stdout (for piping/CI), logs go to stderr
    switch (this.state.config.outputFormat) {
      case 'json': {
        const jsonOutput = JSON.stringify({
          status: report.status,
          findings: report.findings.map(f => ({
            id: f.id, ruleId: f.ruleId, severity: f.severity,
            category: f.category, file: f.file, line: f.line,
            finding: f.finding, fix: f.fix, reference: f.reference,
          })),
          summary: report.summary,
        }, null, 2);
        process.stdout.write(jsonOutput + '\n');
        break;
      }
      case 'github-annotation': {
        const comments = this.reportGenerator.generateGitHubComments(report);
        process.stdout.write(JSON.stringify(comments, null, 2) + '\n');
        break;
      }
      case 'sarif': {
        // SARIF format for GitHub Advanced Security
        const sarif = {
          '': 'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/main/sarif-2.1/schema/sarif-schema-2.1.0.json',
          version: '2.1.0',
          runs: [{
            tool: { driver: { name: 'vibe-production-readiness-agent', version: '0.1.0' } },
            results: report.findings.map(f => ({
              ruleId: f.ruleId,
              level: f.severity === 'BLOCKER' ? 'error' : f.severity === 'HIGH' ? 'warning' : 'note',
              message: { text: f.finding },
              locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: f.line || 1 } } }],
            })),
          }],
        };
        process.stdout.write(JSON.stringify(sarif, null, 2) + '\n');
        break;
      }
      case 'markdown':
      default:
        process.stdout.write(report.markdown + '\n');
        break;
    }
  }

  private buildArchitectureSystemPrompt(blueprint: ParsedBlueprint): string {
    return `You are a Staff Engineer performing an architectural code review.

Project Architecture Blueprint:
- Name: ${blueprint.name}
- Style: ${blueprint.style}
- Layers: ${[...blueprint.layers.keys()].join(', ')}

Layer Rules:
- Domain/Entities layer: MUST NOT import from Application, Infrastructure, or Presentation layers
- Application/Use Cases layer: MAY import from Domain. MUST NOT import from Infrastructure directly.
- Infrastructure layer: MAY import from Domain and Application (implements interfaces).
- Presentation layer: MAY import from Application only (via use case interfaces).

Review the following code changes and identify:
1. BLOCKER: Architecture violations that will cause maintenance debt immediately
2. HIGH: Logic defects that will cause bugs in production
3. MEDIUM: Security or operational hygiene issues
4. LOW: Improvement suggestions

For each finding:
- File: exact file path
- Line: line number (if applicable)
- Severity: BLOCKER | HIGH | MEDIUM | LOW
- Category: ARCHITECTURE | LOGIC | SECURITY | OPERATIONAL
- Finding: clear description of the issue
- Fix: ready-to-apply code fix or concrete instruction

Output as JSON array. Be precise. Do not flag valid patterns as violations.`;
  }

  private buildLogicSystemPrompt(blueprint: ParsedBlueprint): string {
    return `You are a Senior Engineer reviewing code for logic defects and production readiness issues.

Project: ${blueprint.name}

Focus on:
1. Missing await on async operations
2. Empty catch blocks that swallow errors silently
3. Off-by-one errors in pagination, array slicing, date range logic
4. Missing null/undefined checks on external inputs before use
5. Race conditions in concurrent state mutations
6. Error handling paths that leak stack traces to clients

For each finding:
- File: exact file path
- Line: line number
- Severity: BLOCKER | HIGH | MEDIUM | LOW
- Category: LOGIC
- Finding: clear description
- Fix: code fix suggestion

Output as JSON array.`;
  }

  private buildFileReviewPrompt(file: { path: string; fullContent?: string; layer?: string },
    reviewType: 'architecture' | 'logic',
  ): string {
    return `<changed_file path="${file.path}" layer="${file.layer || 'unknown'}">
${(file.fullContent || "").slice(0, 3000)}
</changed_file>

<task>
Review this file for ${reviewType} issues that would affect production readiness.
Focus on issues that automated rules may have missed.
</task>`;
  }

  private updateLlmUsage(inputTokens: number, outputTokens: number, cost: number, callType: string): void {
    this.state.llmUsage.totalCalls++;
    this.state.llmUsage.totalInputTokens += inputTokens;
    this.state.llmUsage.totalOutputTokens += outputTokens;
    this.state.llmUsage.totalCostEstimate += cost;
    if (callType in this.state.llmUsage.callsByType) {
      this.state.llmUsage.callsByType[callType as keyof typeof this.state.llmUsage.callsByType]++;
    }
  }

  private generateBlueprintMarkdown(blueprint: ParsedBlueprint, detection: ReturnType<BlueprintAutoDetector['detect']>): string {
    return `# Architecture Blueprint — Auto-Generated

> Generated by vibe-production-readiness-agent
> Detected style: ${detection.detectedStyle} (confidence: ${detection.confidence})
> Framework: ${detection.framework}

\`\`\`yaml
name: "${blueprint.name}"
architectureStyle: "${blueprint.style}"

layers:
${[...blueprint.layers.entries()].map(([name, def]) => `  ${name}:
    description: "${def.description}"
    paths:
${def.paths.map((p) => `      - "${p}"`).join('\n')}
    allowedImportsFrom:
${def.allowedImportsFrom.map((p) => `      - "${p}"`).join('\n')}
    forbiddenImportsFrom:
${def.forbiddenImportsFrom.map((p) => `      - "${p}"`).join('\n')}`).join('\n\n')}
\`\`\`
`;
  }

  /**
   * Get current agent state (for debugging/monitoring)
   */
  getState(): AgentState {
    return this.state;
  }
}
