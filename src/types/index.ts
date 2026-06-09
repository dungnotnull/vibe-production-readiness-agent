/**
 * Core types for vibe-production-readiness-agent
 * All shared interfaces, type aliases, and enums used across the system.
 */

// ============================================================================
// Architecture Blueprint Types
// ============================================================================

export type ArchitectureStyle = 'hexagonal' | 'clean' | 'ddd' | 'layered' | 'custom';

export type LayerName = string;

export interface LayerDefinition {
  name: LayerName;
  description: string;
  paths: string[];
  allowedImportsFrom: string[];
  forbiddenImportsFrom: string[];
  forbiddenExternals?: string[];
}

export interface CustomRule {
  id: string;
  description: string;
  severity: FindingSeverity;
  pattern?: string;
  fileScope?: LayerName;
  files?: string[];
  checkType?: string;
}

export interface BlueprintConfig {
  name: string;
  architectureStyle: ArchitectureStyle;
  layers: Record<string, Omit<LayerDefinition, "name">>;
  customRules?: CustomRule[];
  approvedExternalDependencies?: Record<LayerName, string[]>;
  exceptions?: BlueprintException[];
}

export interface BlueprintException {
  /** File path pattern to exempt from specific rules */
  path: string;
  /** Rule IDs to ignore for this path */
  ruleIds: string[];
  /** Reason for the exception (documented) */
  reason: string;
}

export interface ParsedBlueprint {
  name: string;
  style: ArchitectureStyle;
  layers: Map<LayerName, LayerDefinition>;
  /** Compiled glob patterns for fast file → layer resolution */
  layerPathPatterns: Map<LayerName, RegExp[]>;
  dependencyRules: DependencyRule[];
  customRules: CustomRule[];
  approvedExternals: Map<LayerName, string[]>;
  exceptions: BlueprintException[];
}

export interface DependencyRule {
  fromLayer: LayerName;
  toLayer: LayerName;
  type: 'ALLOWED' | 'FORBIDDEN';
}

// ============================================================================
// PR Diff Types
// ============================================================================

export type FileStatus = 'added' | 'modified' | 'deleted' | 'renamed';

export interface ChangedFile {
  path: string;
  status: FileStatus;
  additions: number;
  deletions: number;
  patch: string;
  fullContent?: string;
  layer?: LayerName;
}

export interface PrDiff {
  prNumber?: number;
  baseBranch: string;
  headBranch: string;
  changedFiles: ChangedFile[];
  stats: {
    additions: number;
    deletions: number;
    files: number;
  };
}

export interface PrMetadata {
  prNumber: number;
  title: string;
  description: string;
  baseBranch: string;
  headBranch: string;
  author: string;
  url: string;
}

// ============================================================================
// Import Graph Types
// ============================================================================

export interface ImportEdge {
  fromFile: string;
  importPath: string;
  resolvedPath?: string;
  importedSymbols: string[];
  isExternal: boolean;
  importType: 'named' | 'default' | 'namespace' | 'type' | 'side-effect';
}

export interface ImportGraph {
  /** Map from file path → list of import edges from that file */
  edges: Map<string, ImportEdge[]>;
  /** All files that were analyzed */
  analyzedFiles: string[];
}

// ============================================================================
// Finding Types
// ============================================================================

export type FindingSeverity = 'BLOCKER' | 'HIGH' | 'MEDIUM' | 'LOW';

export type FindingCategory = 'ARCHITECTURE' | 'LOGIC' | 'SECURITY' | 'OPERATIONAL';

export interface Finding {
  id: string;
  ruleId: string;
  severity: FindingSeverity;
  category: FindingCategory;
  file: string;
  line?: number;
  column?: number;
  finding: string;
  fix?: string;
  reference?: string; // KB entry reference like [KB-2025-06-01-002]
  source: 'AST' | 'LLM' | 'REGEX';
  suppressed: boolean; // true if # vibe-ignore comment found
  suppressionReason?: string;
}

// ============================================================================
// Report Types
// ============================================================================

export type ReportStatus = 'APPROVED' | 'APPROVED_WITH_WARNINGS' | 'BLOCKED';

export interface ReviewReport {
  status: ReportStatus;
  prNumber?: number;
  branch: string;
  reviewedAt: string;
  filesAnalyzed: number;
  layersAffected: LayerName[];
  blueprintUsed: string;
  knowledgeEntriesReferenced: string[];
  findings: Finding[];
  summary: ReportSummary;
  markdown: string;
}

export interface ReportSummary {
  totalFindings: number;
  bySeverity: Record<FindingSeverity, number>;
  byCategory: Record<FindingCategory, number>;
  blockerCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
}

// ============================================================================
// LLM Types
// ============================================================================

export type LlmCallType =
  | 'architecture-deep-dive'
  | 'logic-review'
  | 'security-review'
  | 'fix-generation'
  | 'pr-summary';

export interface LlmCallConfig {
  callType: LlmCallType;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface LlmCallResult {
  callType: LlmCallType;
  inputTokens: number;
  outputTokens: number;
  costEstimate: number;
  findings: Finding[];
  durationMs: number;
}

export interface LlmUsageTracker {
  totalCalls: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostEstimate: number;
  callsByType: Record<LlmCallType, number>;
}

// ============================================================================
// Rule Engine Types
// ============================================================================

export type RuleDetectionType = 'regex' | 'ast' | 'llm' | 'import-graph' | 'middleware-order';

export interface RuleDefinition {
  id: string;
  name: string;
  category: FindingCategory;
  severity: FindingSeverity;
  detection: {
    type: RuleDetectionType;
    patterns?: (string | RegExp)[];
    check?: string;
  fileScope?: LayerName;
  };
  message: string;
  fixTemplate?: string;
  references?: string[];
  enabled: boolean;
}

// ============================================================================
// Agent Orchestration Types
// ============================================================================

export type AgentMode = 'review-pr' | 'review-diff' | 'review-dir' | 'update-knowledge' | 'init-blueprint';

export interface AgentConfig {
  mode: AgentMode;
  anthropicApiKey?: string;
  githubToken?: string;
  githubRepo?: string;
  blueprintPath?: string;
  knowledgeBrainPath: string;
  diffPath?: string;
  directoryPath?: string;
  prNumber?: number;
  failOnSeverity?: FindingSeverity[];
  ciMode: boolean;
  filterCategories?: FindingCategory[];
  outputFormat: 'markdown' | 'json' | 'github-annotation' | 'sarif';
  llmModel: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

export type AgentStep = 'OBSERVE' | 'THINK' | 'ACT_FAST' | 'ACT_DEEP' | 'REPORT';

export interface AgentState {
  currentStep: AgentStep;
  config: AgentConfig;
  blueprint?: ParsedBlueprint;
  prDiff?: PrDiff;
  prMetadata?: PrMetadata;
  importGraph?: ImportGraph;
  fastPathFindings: Finding[];
  deepPathFindings: Finding[];
  aggregatedFindings: Finding[];
  report?: ReviewReport;
  llmUsage: LlmUsageTracker;
  errors: string[];
}

// ============================================================================
// Knowledge Base Types
// ============================================================================

export interface KnowledgeEntry {
  id: string;
  date: string;
  title: string;
  summary: string;
  categories: string[];
  relevanceScore: number;
  url?: string;
  citation?: string;
}

export interface KnowledgeSearchResult {
  entry: KnowledgeEntry;
  score: number;
}

// ============================================================================
// GitHub Integration Types
// ============================================================================

export interface GitHubReviewComment {
  path: string;
  line: number;
  side: 'LEFT' | 'RIGHT';
  body: string;
}

export interface GitHubReviewPayload {
  owner: string;
  repo: string;
  prNumber: number;
  commitId: string;
  body: string;
  event: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT';
  comments: GitHubReviewComment[];
}
