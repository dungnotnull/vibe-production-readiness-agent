# PROJECT-detail.md — vibe-production-readiness-agent

**Full Technical Specification**
Version: 1.0.0 | Last Updated: 2025-06
Status: Pre-Development → Design Finalized

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Solution Architecture](#3-solution-architecture)
4. [The Architecture Blueprint System](#4-the-architecture-blueprint-system)
5. [Component Specifications](#5-component-specifications)
6. [Rule Engine Specification](#6-rule-engine-specification)
7. [LLM Review Strategy](#7-llm-review-strategy)
8. [Data Flow (E2E)](#8-data-flow-e2e)
9. [API & Interface Design](#9-api--interface-design)
10. [Language Support Matrix](#10-language-support-matrix)
11. [Self-Learning Knowledge System](#11-self-learning-knowledge-system)
12. [GitHub Integration](#12-github-integration)
13. [Security Model](#13-security-model)
14. [Performance Targets](#14-performance-targets)
15. [Risks & Mitigations](#15-risks--mitigations)
16. [Success Metrics](#16-success-metrics)

---

## 1. Project Overview

### 1.1 Name & Tagline
**vibe-production-readiness-agent** — *"Bộ rà soát lỗ hổng logic & Clean Architecture trước khi release"*
The AI-powered pre-release guardian that ensures Vibe-generated code is architecturally sound and operationally safe.

### 1.2 Target Users
- **Primary**: Vibe Coders & AI-assisted developers pushing code to production without deep architectural experience
- **Secondary**: Engineering teams using AI code generation at scale (need automated safety net)
- **Tertiary**: Tech leads who want automated enforcement of their team's architectural decisions

### 1.3 Core Value Proposition

AI code generators (Cursor, Copilot, Claude Code) produce code that is:
- Functionally correct in isolation
- Architecturally naive (no concept of layer boundaries)
- Operationally unaware (debug logs left in, no noise filtering)
- Security-careless (raw errors to client, hardcoded values)

This agent is the **automated Staff Engineer review** that catches these issues before they reach production — acting directly in the PR workflow.

### 1.4 The Blueprint Differentiator
Unlike generic linters, this agent uses a **project-specific Architecture Blueprint** that the developer defines once. All reviews are then evaluated against *this project's declared architecture* — not a generic ruleset. The agent enforces *your decisions*, not someone else's opinions.

---

## 2. Problem Statement

### 2.1 The Vibe Coding Production Gap
Vibe Coders face a specific failure pattern:

```
AI generates 500 lines of code in 10 minutes
    ↓
Developer runs it locally: "it works!"
    ↓
PR merges
    ↓
Production: raw error stack traces to users
            Domain layer calling database directly
            10,000 favicon.ico logs per hour
            API key in source code
```

### 2.2 Why Code Review Doesn't Catch This
- Human reviewers focus on business logic, not architecture hygiene
- Reviewers are busy — they skim large AI-generated PRs
- Architectural violations are subtle: `import { UserRepository } from '../../infrastructure/db'` looks innocent
- Operational issues only manifest at scale (noise logs, missing rate limits)

### 2.3 Why Existing Tools Are Insufficient

| Tool | Gap |
|------|-----|
| ESLint / Pylint | Syntactic, not semantic. Can't reason about layer boundaries. |
| SonarQube | Generic rules. No project-specific architecture awareness. |
| Semgrep | Pattern matching only. No cross-file reasoning. |
| GitHub Copilot Review | Suggests, doesn't enforce. No architecture context. |
| Human PR review | Slow, inconsistent, misses patterns across many files. |

---

## 3. Solution Architecture

### 3.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        INPUT LAYER                               │
│  GitHub PR Diff  │  Local Git Diff  │  Directory Scan            │
│  (via API)       │  (git diff)      │  (full repo review)        │
└──────────────────┬──────────────────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────────────────┐
│                   PR DIFF PARSER                                  │
│  → Changed files list                                             │
│  → Added / removed / modified lines per file                     │
│  → File paths → Layer mapping (via Blueprint)                    │
└──────────────────┬──────────────────────────────────────────────┘
                   │
         ┌─────────┴──────────┐
         │                    │
┌────────▼────────┐  ┌────────▼─────────────────────────────────┐
│  FAST PATH      │  │  DEEP PATH (LLM-Assisted)                 │
│  (AST + Rules)  │  │                                           │
│  < 3 seconds    │  │  Blueprint Context + Knowledge Context    │
│                 │  │  + Changed Code → Claude API              │
│ Import graph    │  │                                           │
│ Secret regex    │  │  Architecture violation reasoning         │
│ console.log     │  │  Logic defect analysis                    │
│ Missing await   │  │  Fix suggestion generation                │
│ Noise patterns  │  │                                           │
└────────┬────────┘  └────────┬─────────────────────────────────┘
         │                    │
┌────────▼────────────────────▼─────────────────────────────────┐
│                   FINDING AGGREGATOR                             │
│  Merge AST findings + LLM findings → deduplicate → rank        │
└─────────────────────────┬──────────────────────────────────────┘
                          │
┌─────────────────────────▼──────────────────────────────────────┐
│                   REPORT GENERATOR                               │
│  JSON findings → Markdown report → GitHub PR review comment     │
│  Status: ✅ APPROVED | ⚠️ APPROVED WITH WARNINGS | 🚫 BLOCKED   │
└─────────────────────────────────────────────────────────────────┘
```

### 3.2 Agent Orchestration Flow (ReAct)

```
Step 1: OBSERVE
  - Fetch PR diff from GitHub API
  - Load ARCHITECTURE-BLUEPRINT.md from repo root
  - Load top-5 relevant SECOND-KNOWLEDGE-BRAIN entries

Step 2: THINK
  - Identify affected layers from changed file paths
  - Determine which rule categories are relevant
  - Plan tool execution sequence

Step 3: ACT (Fast Path — always runs)
  - parse_imports(changed_files) → ImportGraph
  - check_layer_violations(ImportGraph, blueprint) → ViolationList
  - scan_secrets(changed_files) → SecretFindings
  - scan_debug_artifacts(changed_files) → DebugFindings
  - scan_noise_patterns(changed_files) → NoiseFindings

Step 4: ACT (Deep Path — for complex findings)
  - For each file with MEDIUM+ fast-path findings: llm_review(file, blueprint, knowledge)
  - For changed files in Domain/Application layer: llm_architecture_review(file, blueprint)
  - llm_generate_fixes(findings) → FixSuggestions

Step 5: REPORT
  - aggregate_findings(fast_findings, llm_findings)
  - generate_report(aggregated, pr_metadata)
  - post_github_comment(report) OR output_markdown(report)
```

---

## 4. The Architecture Blueprint System

### 4.1 What Is a Blueprint?

A Blueprint is a YAML/Markdown file committed to the project repository at `ARCHITECTURE-BLUEPRINT.md`. It declares:
1. Layer definitions (name, directory patterns)
2. Allowed dependency directions
3. Forbidden patterns (specific anti-patterns for this project)
4. Project-specific conventions

### 4.2 Blueprint Schema

```yaml
# ARCHITECTURE-BLUEPRINT.md
# ============================================================
# Project Architecture Blueprint — vibe-production-readiness-agent
# Reviewed and approved by: [Team Lead Name]
# Last updated: 2025-06-01
# ============================================================

name: "My Project"
architecture_style: "hexagonal"  # clean | hexagonal | ddd | layered | custom

layers:
  domain:
    description: "Core business logic and entities. Zero external dependencies."
    paths:
      - "src/domain/**"
      - "src/core/**"
    allowed_imports_from: []  # NOTHING — domain depends on nothing
    forbidden_imports_from:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - external: ["typeorm", "prisma", "mongoose", "axios", "express"]

  application:
    description: "Use cases and application services. Orchestrates domain objects."
    paths:
      - "src/application/**"
      - "src/use-cases/**"
      - "src/services/**"
    allowed_imports_from:
      - "src/domain/**"
    forbidden_imports_from:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - external: ["typeorm", "prisma", "mongoose", "pg", "mysql2"]

  infrastructure:
    description: "Database, external APIs, file system, messaging. Implements domain interfaces."
    paths:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - "src/repositories/**"
    allowed_imports_from:
      - "src/domain/**"
      - "src/application/**"
    forbidden_imports_from: []  # Infrastructure may use anything

  presentation:
    description: "HTTP controllers, GraphQL resolvers, CLI handlers."
    paths:
      - "src/controllers/**"
      - "src/resolvers/**"
      - "src/routes/**"
      - "src/http/**"
    allowed_imports_from:
      - "src/application/**"  # Only through use case interfaces
    forbidden_imports_from:
      - "src/domain/**"      # Must not access domain directly
      - "src/infrastructure/**"

custom_rules:
  - id: "no-raw-error-to-client"
    description: "HTTP responses must never contain raw Error objects or stack traces"
    severity: BLOCKER
    pattern: "res\\.json\\(err\\)|res\\.send\\(error\\.stack\\)|res\\.json\\(error\\)"

  - id: "no-debug-log-in-prod-config"
    description: "Production config files must not enable debug logging"
    severity: HIGH
    files: ["config/production.*", ".env.production"]
    pattern: "LOG_LEVEL=debug|log_level.*debug"

  - id: "favicon-noise-filter"
    description: "Middleware must filter favicon.ico and static noise before logger"
    severity: MEDIUM
    check_type: "middleware_order"

approved_external_dependencies:
  domain: []
  application: ["zod", "date-fns", "lodash"]
  infrastructure: ["typeorm", "prisma", "axios", "ioredis", "bull"]
  presentation: ["express", "fastify", "zod"]
```

### 4.3 Built-in Blueprint Templates

The agent ships with 4 production-ready Blueprint templates:

**BLUEPRINT-nodejs-hexagonal.md** — For NestJS / Express with Hexagonal Architecture
- Ports & Adapters pattern
- Inbound adapters (HTTP, GraphQL, CLI) → Application core → Outbound adapters (DB, APIs)

**BLUEPRINT-python-ddd.md** — For FastAPI / Django with Domain-Driven Design
- Aggregates, Value Objects, Domain Events
- Repository pattern for persistence
- Application services as command/query handlers

**BLUEPRINT-nextjs-fullstack.md** — For Next.js App Router full-stack
- Server Components layer (no client state)
- Server Actions (thin application layer)
- Data access layer (db queries, isolated)
- Shared UI components

**BLUEPRINT-generic-clean.md** — Language-agnostic Clean Architecture
- Uncle Bob's original rings: Entities → Use Cases → Interface Adapters → Frameworks
- Dependency Rule: source code dependencies point inward only

### 4.4 Blueprint Auto-Detection

If no `ARCHITECTURE-BLUEPRINT.md` exists, the agent:
1. Scans `package.json` / `pyproject.toml` / `go.mod` for framework clues
2. Analyzes directory tree patterns (presence of `domain/`, `infrastructure/`, `use-cases/`, etc.)
3. Suggests the most likely Blueprint template
4. Runs analysis with MEDIUM confidence (noted in report)
5. Offers to generate and commit a Blueprint to the repo

---

## 5. Component Specifications

### 5.1 PR Diff Parser (`src/agents/pr-diff-parser/`)

**Input Sources:**
- GitHub PR: `GET /repos/{owner}/{repo}/pulls/{pr_number}/files` (octokit)
- Local git diff: `git diff main...HEAD --unified=3 --name-only`
- Raw unified diff file: parse standard unified diff format

**Output:**
```typescript
interface PrDiff {
  prNumber?: number;
  baseBranch: string;
  headBranch: string;
  changedFiles: ChangedFile[];
  stats: { additions: number; deletions: number; files: number };
}

interface ChangedFile {
  path: string;                    // "src/domain/user/User.ts"
  status: 'added' | 'modified' | 'deleted' | 'renamed';
  additions: number;
  deletions: number;
  patch: string;                   // The actual diff content
  fullContent?: string;            // Full file content (fetched on demand)
  layer?: LayerName;               // Resolved against Blueprint
}
```

**Large PR Handling:**
- PRs > 50 files: summarize unchanged files, analyze only changed ones
- PRs > 10,000 additions: warn user; offer to analyze specific subdirectories

### 5.2 Blueprint Parser (`src/agents/blueprint-parser/`)

**Responsibilities:**
1. Load and parse `ARCHITECTURE-BLUEPRINT.md` from repo root (or specified path)
2. Validate Blueprint schema (required fields, valid layer names)
3. Compile path patterns into regex/glob matchers for fast file → layer lookup
4. Build **DependencyRuleGraph**: allowed and forbidden import edges
5. Cache parsed Blueprint for the session

```typescript
interface ParsedBlueprint {
  name: string;
  style: ArchitectureStyle;
  layers: Map<LayerName, LayerDefinition>;
  dependencyRules: DependencyRule[];
  customRules: CustomRule[];
  approvedExternals: Map<LayerName, string[]>;
}

interface DependencyRule {
  fromLayer: LayerName;
  toLayer: LayerName;
  type: 'ALLOWED' | 'FORBIDDEN';
}

// Fast lookup: which layer does this file belong to?
function resolveFileToLayer(filePath: string, blueprint: ParsedBlueprint): LayerName | null
```

### 5.3 Import Graph Builder (`src/agents/import-graph-builder/`)

**Purpose:** Construct the import dependency graph for changed files to enable layer violation detection.

**TypeScript/JavaScript Import Extraction (ts-morph):**
```typescript
import { Project } from 'ts-morph';

function extractImports(filePath: string): ImportEdge[] {
  const project = new Project({ useInMemoryFileSystem: true });
  const sourceFile = project.addSourceFileAtPath(filePath);

  return sourceFile.getImportDeclarations().map(imp => ({
    fromFile: filePath,
    importPath: imp.getModuleSpecifierValue(),
    importedSymbols: imp.getNamedImports().map(n => n.getName()),
    isTypeOnly: imp.isTypeOnly(),
  }));
}
```

**Python Import Extraction:**
```python
import ast

def extract_imports(filepath: str) -> list[ImportEdge]:
    with open(filepath) as f:
        tree = ast.parse(f.read())
    
    edges = []
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            edges.append({
                "from_file": filepath,
                "module": node.module,
                "names": [alias.name for alias in node.names],
                "level": node.level,  # relative import depth
            })
        elif isinstance(node, ast.Import):
            edges.append({
                "from_file": filepath,
                "module": None,
                "names": [alias.name for alias in node.names],
                "level": 0,
            })
    return edges
```

**Resolution Strategy:**
- Resolve relative imports (`../../infrastructure/db`) to absolute paths
- Map resolved path against Blueprint layer definitions
- Flag: `fromLayer → toLayer` pair against DependencyRuleGraph

### 5.4 Layer Violation Detector (`src/agents/layer-violation-detector/`)

**Core Algorithm:**
```typescript
function detectLayerViolations(
  importGraph: ImportEdge[],
  blueprint: ParsedBlueprint,
  changedFiles: string[]
): Finding[] {
  const findings: Finding[] = [];

  for (const edge of importGraph) {
    // Only analyze imports IN changed files
    if (!changedFiles.includes(edge.fromFile)) continue;

    const fromLayer = resolveFileToLayer(edge.fromFile, blueprint);
    const toLayer = resolveImportToLayer(edge.importPath, blueprint);

    if (!fromLayer || !toLayer) continue;

    const rule = blueprint.dependencyRules.find(
      r => r.fromLayer === fromLayer && r.toLayer === toLayer
    );

    if (rule?.type === 'FORBIDDEN') {
      findings.push({
        severity: 'BLOCKER',
        category: 'ARCHITECTURE',
        file: edge.fromFile,
        finding: `Layer violation: ${fromLayer} imports from ${toLayer}. ` +
                 `The ${fromLayer} layer must not depend on ${toLayer}.`,
        importPath: edge.importPath,
        fix: generateArchitectureFix(edge, fromLayer, toLayer, blueprint),
      });
    }

    // Check forbidden external dependencies
    const approvedExternals = blueprint.approvedExternals.get(fromLayer) ?? [];
    if (isExternalPackage(edge.importPath) && !approvedExternals.includes(getPackageName(edge.importPath))) {
      findings.push({ severity: 'HIGH', category: 'ARCHITECTURE', ... });
    }
  }

  return findings;
}
```

**Fix Generation for Architecture Violations:**
- Domain imports Infrastructure directly → Suggest: Create interface in Domain, implement in Infrastructure, inject via constructor
- Application imports DB ORM directly → Suggest: Use Repository interface pattern
- Presentation imports Domain entity directly → Suggest: Use Application DTO/Response type instead

### 5.5 Logic Defect Scanner (`src/agents/logic-defect-scanner/`)

**AST-Based Detections (fast path, deterministic):**

| Check | AST Pattern | Severity |
|-------|------------|----------|
| Missing `await` on async call | `CallExpression` of `async` function without `AwaitExpression` parent | HIGH |
| Silent error swallow | `CatchClause` with empty body or only comment | HIGH |
| Unreachable code | Statement after `ReturnStatement` / `ThrowStatement` in same block | MEDIUM |
| `console.log` in production path | `CallExpression` with callee `console.log/debug/trace` | MEDIUM |
| Unchecked array index | `ArrayAccess` without length check | MEDIUM |
| Empty catch rethrow | `catch(e) {}` or `catch(e) { /* ignore */ }` | HIGH |

**LLM-Assisted Detections (semantic, context-dependent):**

| Check | Why LLM Needed | Prompt Focus |
|-------|---------------|-------------|
| Race condition in shared state | Requires understanding execution order across async calls | "Is this state mutation safe under concurrent access?" |
| Off-by-one in pagination | Requires understanding business intent of page/offset math | "Does this pagination formula handle edge cases: 0 items, last page, exact multiples?" |
| Missing validation on user input | Requires understanding which inputs are external | "Is all user-controlled input validated before use?" |
| Incorrect date range logic | Context-dependent (inclusive vs exclusive bounds) | "Are these date range comparisons correct for the described use case?" |

### 5.6 Security Scanner (`src/agents/security-scanner/`)

**Pattern-Based Detections (regex + AST, zero LLM cost):**

```typescript
const SECURITY_PATTERNS = [
  {
    id: 'raw-error-to-client',
    severity: 'BLOCKER',
    patterns: [
      /res\.json\(\s*err\s*\)/,
      /res\.send\(\s*error\.stack\s*\)/,
      /res\.json\(\s*error\s*\)/,
      /return\s+\{\s*error:\s*err\s*\}/,
      /throw\s+err\b.*\/\/ exposed/,  // Common "I know what I'm doing" anti-pattern
    ],
    message: "Raw Error object or stack trace sent to HTTP client. Leaks internal implementation details.",
    fix: "Use an error mapping layer: return { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } }",
  },
  {
    id: 'hardcoded-secret',
    severity: 'BLOCKER',
    patterns: [
      /(?:api[_-]?key|apikey|secret|password|passwd|token|auth)['":\s=]+['"]([\w\-]{16,})['"]/i,
      /(?:sk-|pk-|Bearer\s)[a-zA-Z0-9\-_]{20,}/,
      /mongodb\+srv:\/\/[^:]+:[^@]+@/,
      /postgres:\/\/[^:]+:[^@]+@/,
    ],
    message: "Potential hardcoded secret detected in source code.",
    fix: "Move to environment variable: process.env.SECRET_NAME",
  },
  {
    id: 'cors-wildcard-production',
    severity: 'HIGH',
    patterns: [/cors\(\s*\{\s*origin:\s*['"`]\*['"`]/],
    files: ['config/production.*', 'src/app.*', 'server.*'],
    message: "CORS wildcard origin in production configuration.",
    fix: "Set specific allowed origins: cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') })",
  },
  {
    id: 'debug-route-exposed',
    severity: 'HIGH',
    patterns: [
      /router\.(get|post|all)\(['"`]\/?(?:debug|test|__dev__|internal\/debug)/i,
      /app\.(get|post)\(['"`]\/?(?:debug|test|__dev__)/i,
    ],
    message: "Debug/test route exposed in production code.",
    fix: "Wrap in: if (process.env.NODE_ENV !== 'production') { ... }",
  },
  {
    id: 'sql-injection-risk',
    severity: 'BLOCKER',
    patterns: [
      /query\(`[^`]*\$\{[^}]*(?:req\.|body\.|params\.|query\.)[^}]*\}`\)/,
      /\.query\(.*\+\s*req\./,
    ],
    message: "Potential SQL injection via string interpolation with request data.",
    fix: "Use parameterized queries: query('SELECT * FROM users WHERE id = $1', [req.params.id])",
  },
  {
    id: 'sensitive-data-logged',
    severity: 'HIGH',
    patterns: [
      /console\.log\(.*(?:password|token|secret|credit.?card|ssn|cvv)/i,
      /logger\.(info|debug|log)\(.*(?:password|token|secret)/i,
    ],
    message: "Sensitive data field name detected in log statement.",
    fix: "Redact sensitive fields before logging: { ...user, password: '[REDACTED]' }",
  },
];
```

**LLM-Assisted Security Checks:**
- Missing authorization guard on new endpoints (requires understanding the route's sensitivity)
- Insecure direct object reference (IDOR) — requires understanding ownership model
- Business logic authorization bypass (e.g., user can access other users' resources)

### 5.7 Operational Scanner (`src/agents/operational-scanner/`)

**Noise Request Filter Detector:**

One of the unique value-adds of this agent — detecting when high-frequency noise requests are hitting application-level middleware (logging, analytics, rate limiting) unnecessarily.

```typescript
// Detect: Is the logger middleware applied BEFORE noise filter?
// This causes 1000s of favicon.ico log lines per hour.

function checkMiddlewareOrder(sourceFile: SourceFile, blueprint: ParsedBlueprint): Finding[] {
  const middlewareRegistrations = extractExpressMiddleware(sourceFile);
  
  const loggerIndex = middlewareRegistrations.findIndex(m => 
    m.name.match(/logger|morgan|winston|pino|bunyan/i)
  );
  const noiseFilterIndex = middlewareRegistrations.findIndex(m =>
    m.name.match(/noiseFilter|staticFilter|ignoreAssets/i) ||
    m.body?.includes('favicon.ico') ||
    m.body?.includes('.ico') ||
    m.body?.includes('robots.txt')
  );

  if (loggerIndex !== -1 && (noiseFilterIndex === -1 || noiseFilterIndex > loggerIndex)) {
    return [{
      severity: 'MEDIUM',
      category: 'OPERATIONAL',
      finding: 'Logger middleware registered before noise-request filter. ' +
               'Static asset requests (favicon.ico, robots.txt) will pollute application logs.',
      fix: `Register noise filter BEFORE logger middleware:
app.use((req, res, next) => {
  if (req.url.match(/\\.(ico|png|jpg|css|js|woff|woff2)$/) || req.url === '/robots.txt') {
    return res.status(204).end();
  }
  next();
});
app.use(logger); // After noise filter`,
    }];
  }
  return [];
}
```

**Operational Checks List:**

| Check | Detection Method | Severity |
|-------|-----------------|----------|
| Logger before noise filter | Middleware order AST analysis | MEDIUM |
| Health check doing DB query | LLM: is `/health` or `/ping` handler touching DB? | HIGH |
| Missing request timeout | AST: no `timeout` config on HTTP server / client | MEDIUM |
| Missing rate limiting on auth routes | LLM: is POST /login, /register protected? | HIGH |
| Synchronous file I/O in request path | AST: `fs.readFileSync` / `fs.writeFileSync` in controller | HIGH |
| Large payload no size limit | AST: no `bodyParser.json({ limit: '...' })` | MEDIUM |
| Missing pagination on list endpoints | LLM: does GET /resources return potentially unbounded list? | MEDIUM |

### 5.8 Report Generator (`src/agents/report-generator/`)

**Output Format:**

```markdown
# 🔍 Production Readiness Review — PR #42

**Status**: 🚫 BLOCKED
**Branch**: `feature/user-auth` → `main`
**Reviewed**: 2025-06-01 14:23 UTC
**Files analyzed**: 12 changed files across 3 layers
**Architecture Blueprint**: `ARCHITECTURE-BLUEPRINT.md` ✅ found
**Knowledge context**: 3 KB entries referenced

---

## Summary

| Severity | Count | Categories |
|----------|-------|------------|
| 🔴 BLOCKER | 2 | ARCHITECTURE (1), SECURITY (1) |
| 🟠 HIGH | 3 | LOGIC (2), SECURITY (1) |
| 🟡 MEDIUM | 4 | OPERATIONAL (3), ARCHITECTURE (1) |
| 🔵 LOW | 1 | OPERATIONAL (1) |

**Verdict**: This PR contains 2 BLOCKER issues that must be resolved before merging.

---

## 🔴 BLOCKER Issues

### [B-1] Architecture Violation: Domain layer imports Infrastructure
**File**: `src/domain/user/UserService.ts:8`
**Rule**: Domain layer MUST NOT import from Infrastructure layer
**Reference**: [KB-2025-06-01-002] (Clean Architecture — Dependency Rule)

```typescript
// ❌ Current (BLOCKER)
import { UserRepository } from '../../infrastructure/database/UserRepository';

// ✅ Fix: Use the Repository interface defined in Domain
import { IUserRepository } from '../repositories/IUserRepository';
// Inject via constructor — the Infrastructure implementation is provided by DI container
```

**Why this matters**: The Domain layer is the innermost ring. If it depends on Infrastructure,
you can no longer swap databases, test without a DB, or reuse domain logic in other contexts.

---
[... remaining findings ...]

---

## Referenced Knowledge Base Entries
- [KB-2025-06-01-002]: Clean Architecture — Dependency Rule (Robert C. Martin)
- [KB-2025-06-01-008]: OWASP — Error Handling Cheat Sheet
- [KB-2025-06-01-011]: Node.js Production Checklist (2025)
```

**GitHub PR Review Integration:**
- Post findings as inline comments on specific diff lines (GitHub Review API)
- Use `suggestion` blocks for auto-applicable 1-line fixes
- Post summary as PR review comment with approval/request-changes action
- Add labels: `architecture-violation`, `security-issue`, `blocked-production-readiness`

---

## 6. Rule Engine Specification

### 6.1 Rule DSL

Rules are declared as YAML (separate from Blueprint) and loaded at startup:

```yaml
# src/rules/security-rules.yaml
rules:
  - id: raw-error-to-client
    name: "Raw Error Exposed to Client"
    category: SECURITY
    severity: BLOCKER
    detection:
      type: regex
      patterns:
        - 'res\.json\(\s*err\s*\)'
        - 'res\.send\(\s*error\.stack\s*\)'
      file_scope: "presentation"  # Only check in Presentation layer files
    message: "Raw Error object sent to HTTP client. Leaks internals."
    fix_template: |
      return res.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' }
      });
    references:
      - "[KB-2025-06-01-008]"  # OWASP Error Handling

  - id: missing-await
    name: "Missing await on async operation"
    category: LOGIC
    severity: HIGH
    detection:
      type: ast
      check: "unawaitedAsyncCall"
    message: "Async function called without await. Result is a Promise, not the resolved value."
    fix_template: "Add 'await' before the function call."
```

### 6.2 Rule Categories

| Category | Rule Count (initial) | Detection Method |
|----------|---------------------|-----------------|
| ARCHITECTURE | 8 rules | Import graph + Blueprint |
| SECURITY | 12 rules | Regex + AST + LLM |
| LOGIC | 10 rules | AST + LLM |
| OPERATIONAL | 8 rules | AST + middleware order analysis |
| **Total** | **38 rules** | — |

### 6.3 Rule Extension by Blueprint

Custom rules in the Blueprint are merged with built-in rules at load time. Blueprint custom rules take precedence on ID conflicts — allowing projects to override built-in rules.

---

## 7. LLM Review Strategy

### 7.1 LLM Call Budget per PR

| PR Size | Max LLM Calls | Estimated Token Cost |
|---------|-------------|---------------------|
| Small (< 5 files) | 3–5 | ~5,000 tokens |
| Medium (5–20 files) | 5–10 | ~15,000 tokens |
| Large (20–50 files) | 10–15 | ~30,000 tokens |
| XL (50+ files) | Capped at 15 | ~40,000 tokens + warning |

### 7.2 LLM Call Types

**Call Type 1: Architecture Deep-Dive (per-file, high-priority layers)**
- Triggered: Changed files in Domain or Application layer
- Input: File content + Blueprint + adjacent interfaces
- Output: JSON array of findings (BLOCKER/HIGH architecture issues)

**Call Type 2: Logic Review (per-file, when AST finds suspicious patterns)**
- Triggered: File has ≥1 AST-detected logic flag
- Input: File content + specific flagged lines + context (adjacent files if referenced)
- Output: Confirmed/dismissed findings + fix suggestions

**Call Type 3: Security Review (targeted)**
- Triggered: New endpoint handlers, auth-related files, config changes
- Input: Endpoint code + auth middleware chain + Blueprint
- Output: Security findings with OWASP references

**Call Type 4: Fix Generation (for BLOCKER findings)**
- Triggered: After findings aggregated, for BLOCKER severity
- Input: Finding description + original code + Blueprint
- Output: Ready-to-apply corrected code (GitHub suggestion format)

**Call Type 5: PR Summary (once per PR)**
- Triggered: After all findings collected
- Input: All findings + PR description + changed file list
- Output: Executive summary (3–5 sentences, non-technical for PR description)

### 7.3 Prompt Context Assembly

```typescript
function buildReviewContext(
  file: ChangedFile,
  blueprint: ParsedBlueprint,
  knowledgeEntries: KnowledgeEntry[]
): string {
  return `
<blueprint>
${summarizeBlueprint(blueprint)}  // Max 1500 tokens
</blueprint>

<knowledge>
${knowledgeEntries.map(e => `[${e.id}] ${e.summary}`).join('\n\n')}
</knowledge>

<changed_file path="${file.path}" layer="${file.layer}">
${file.fullContent}  // Max 3000 tokens per file
</changed_file>

<task>
Review this file for production readiness issues. Focus on:
1. Layer boundary violations per the Blueprint
2. Logic defects (missing error handling, async bugs, edge cases)
3. Security issues (data exposure, injection, auth gaps)
4. Operational issues (debug artifacts, noise, missing guards)

Output ONLY as JSON array of findings.
</task>
  `;
}
```

---

## 8. Data Flow (E2E)

### 8.1 Full PR Review Flow

```
GitHub PR #42 triggered (webhook or manual)
  ↓
PR Diff Parser → 12 changed files, 340 additions
  ↓
Blueprint Parser → Load ARCHITECTURE-BLUEPRINT.md
  → Layers: domain (8 files), application (3 files), presentation (1 file)
  ↓
Knowledge Retriever → Top-3 relevant KB entries for changed files' categories
  ↓
PARALLEL EXECUTION:
  ├── Import Graph Builder → 47 import edges found
  │   └── Layer Violation Detector → 1 BLOCKER: domain imports infrastructure
  │
  ├── Security Scanner (regex) → 1 BLOCKER: raw error to client on line 45
  │
  ├── Logic Scanner (AST) → 2 HIGH: missing await (line 23, 67)
  │
  └── Operational Scanner → 1 MEDIUM: logger before noise filter
  ↓
Fast-path findings: 4 (1 BLOCKER arch + 1 BLOCKER sec + 2 HIGH + 1 MEDIUM)
  ↓
LLM Deep Path (triggered because Domain layer changed):
  ├── Architecture review: domain/UserService.ts → confirms BLOCKER, adds 1 more MEDIUM
  ├── Logic review: application/CreateOrderUseCase.ts → confirms 1 missing await, adds 1 off-by-one risk
  └── Fix generation: BLOCKER findings → 2 ready-to-apply fixes
  ↓
Finding Aggregation → 9 total findings (2 BLOCKER, 3 HIGH, 4 MEDIUM)
  ↓
Report Generation → Markdown + GitHub PR review
  ↓
GitHub PR: 🚫 REQUEST CHANGES posted with inline comments
```

### 8.2 Knowledge Update Flow

```
Schedule: Weekly (Sunday 02:00 UTC) OR `npm run agent -- --mode update-knowledge`
  ↓
Knowledge Updater:
  ├── arXiv cs.SE (Software Engineering) — last 7 days
  ├── OWASP blog/releases — check for new advisories
  ├── Node.js security releases — check github.com/nodejs/security-wg
  ├── Clean Architecture / DDD community blogs (martinfowler.com, blog.cleancoder.com)
  └── NestJS / FastAPI changelog — new version best practices
  ↓
Content Filter → Relevance score > 0.5 → Accept
  ↓
LLM Summarizer (claude-haiku) → 200-word summary + applicability notes
  ↓
Append to SECOND-KNOWLEDGE-BRAIN.md
  ↓
Re-index ChromaDB collection → Updated semantic search
```

---

## 9. API & Interface Design

### 9.1 CLI Interface

```bash
# Review a GitHub PR
vibe-prod review --pr 42 --repo owner/repo

# Review local diff
vibe-prod review --diff ./changes.diff

# Review entire directory (onboarding existing project)
vibe-prod review --dir ./src --blueprint ./ARCHITECTURE-BLUEPRINT.md

# CI mode: exit 1 on BLOCKER
vibe-prod review --pr $PR_NUMBER --ci --fail-on BLOCKER HIGH

# Generate Blueprint from existing project
vibe-prod init-blueprint --dir ./src --output ./ARCHITECTURE-BLUEPRINT.md

# Show findings for specific category only
vibe-prod review --pr 42 --filter ARCHITECTURE

# Update knowledge base
vibe-prod update-knowledge [--sources owasp,arxiv,nodejs-security]
```

### 9.2 GitHub Actions Integration

```yaml
# .github/workflows/production-readiness.yml
name: Production Readiness Check
on:
  pull_request:
    types: [opened, synchronize, reopened]

jobs:
  readiness-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Run Production Readiness Agent
        uses: vibe-production-readiness-agent/action@v1
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
          anthropic-api-key: ${{ secrets.ANTHROPIC_API_KEY }}
          blueprint-path: ARCHITECTURE-BLUEPRINT.md
          fail-on-severity: BLOCKER
          post-review-comment: true
          post-pr-labels: true
```

### 9.3 Programmatic API

```typescript
import { ProductionReadinessAgent } from 'vibe-production-readiness-agent';

const agent = new ProductionReadinessAgent({
  anthropicKey: process.env.ANTHROPIC_API_KEY!,
  githubToken: process.env.GITHUB_TOKEN,
  blueprintPath: './ARCHITECTURE-BLUEPRINT.md',
  knowledgeBrainPath: './SECOND-KNOWLEDGE-BRAIN.md',
});

// Review a PR
const report = await agent.reviewPR({ owner: 'org', repo: 'my-repo', prNumber: 42 });
console.log(report.status);  // 'BLOCKED' | 'APPROVED_WITH_WARNINGS' | 'APPROVED'

// Review local files
const report = await agent.reviewDiff({ diffPath: './my.diff' });

// Get findings programmatically
report.findings.filter(f => f.severity === 'BLOCKER').forEach(f => {
  console.log(`${f.file}:${f.line} — ${f.finding}`);
});
```

### 9.4 Webhook / Event-Driven Mode

```typescript
// server.ts — Run as a webhook receiver for GitHub App integration
app.post('/webhook', async (req, res) => {
  const { action, pull_request, repository } = req.body;
  if (action === 'opened' || action === 'synchronize') {
    await agent.reviewPR({
      owner: repository.owner.login,
      repo: repository.name,
      prNumber: pull_request.number,
    });
  }
  res.status(200).end();
});
```

---

## 10. Language Support Matrix

| Language | Import Extraction | AST Security | AST Logic | Blueprint Enforcement |
|----------|------------------|-------------|-----------|----------------------|
| TypeScript | ✅ `ts-morph` | ✅ Full | ✅ Full | ✅ Full |
| JavaScript (ESM/CJS) | ✅ `@babel/parser` | ✅ Full | ✅ Full | ✅ Full |
| Python | ✅ `ast` module | ✅ Full | ✅ Partial | ✅ Full |
| Go | ⚠️ Regex-based | ⚠️ Limited | ❌ | ✅ Path-based |
| Java/Kotlin | ⚠️ Regex-based | ⚠️ Limited | ❌ | ✅ Path-based |
| **LLM fallback** | ✅ For all | ✅ For all | ✅ For all | ✅ For all |

*For unsupported languages: fall back to LLM-only analysis with Blueprint path rules.*

---

## 11. Self-Learning Knowledge System

Same architecture as `vibe-db-optimizer-agent` with domain-specific sources:

### Sources (Production Readiness Domain)
| Source | Content | Frequency |
|--------|---------|-----------|
| `blog.cleancoder.com` | Uncle Bob's Clean Architecture updates | Monthly |
| `martinfowler.com` | Architecture patterns, DDD, refactoring | Monthly |
| OWASP blog + releases | Security advisories, new cheat sheets | Weekly |
| `nodejs.org/en/blog/vulnerability` | Node.js security vulnerabilities | On release |
| NestJS changelog | New security/architecture best practices | On release |
| FastAPI docs changelog | Python best practices | On release |
| arXiv cs.SE | Software architecture research papers | Weekly |

### Knowledge Categories Tracked
- Clean Architecture violations and remediation patterns
- OWASP Top 10 updates and new vulnerability classes
- Framework-specific architectural best practices
- Production incident post-mortems and their architectural root causes
- New security CVEs relevant to common Node.js/Python dependencies

---

## 12. GitHub Integration

### 12.1 Required Permissions

| Permission | Scope | Required For |
|-----------|-------|-------------|
| `pull_requests: read` | Read PR content and diff | Analysis |
| `contents: read` | Read repository files (Blueprint, full file content) | Blueprint loading |
| `pull_requests: write` | Post review comments | Review posting (optional) |
| `issues: write` | Add labels | Label posting (optional) |

### 12.2 GitHub App vs Token

- **Personal Access Token**: Simplest setup, works for private use
- **GitHub App**: Recommended for team/org deployment — granular permissions, audit log

### 12.3 Review Comment Format

```typescript
// GitHub suggestion block (auto-applicable fix)
const suggestionComment = `
**🚫 BLOCKER — Architecture Violation**

Domain layer must not import from Infrastructure.

\`\`\`suggestion
import { IUserRepository } from '../repositories/IUserRepository';
\`\`\`

**Why**: [KB-2025-06-01-002] The Dependency Rule states all source code dependencies must point inward. Domain → Infrastructure creates a dependency on a detail (the database), violating the stability principle.
`;
```

---

## 13. Security Model

- GitHub token: minimal permissions (read-only preferred)
- PR content: processed in memory only, never persisted
- Anthropic API key: via environment variable, never logged
- Blueprint files: read-only access to repository
- No outbound network calls except: Anthropic API, GitHub API, knowledge crawl sources (allowlisted)
- Crawl output: sanitized, size-limited (10KB max per entry)

---

## 14. Performance Targets

| Metric | Target |
|--------|--------|
| Fast-path analysis (AST + rules) | < 3 seconds for any PR size |
| Full analysis (small PR, < 5 files) | < 30 seconds |
| Full analysis (medium PR, 20 files) | < 90 seconds |
| Full analysis (large PR, 50 files) | < 3 minutes |
| Blueprint parsing | < 1 second |
| Knowledge semantic search | < 200ms |
| GitHub comment posting | < 5 seconds |
| Weekly knowledge update | < 20 minutes |

---

## 15. Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|-----------|
| False positive architecture violations (valid import flagged) | Medium | High | Blueprint `exceptions` field; LLM confirmation before BLOCKER |
| LLM hallucinating non-existent security issues | Medium | Medium | Cross-validate LLM findings against AST evidence; require code reference |
| Large PR exhausts LLM context window | Medium | Medium | File chunking; prioritize by layer importance |
| Blueprint not found / malformed | Medium | High | Auto-detect from directory structure; graceful fallback with warning |
| GitHub API rate limiting | Low | Medium | Exponential backoff; cache file content during session |
| Too many findings overwhelming developer | Medium | High | Cap displayed findings at 10; summarize LOW+ as count only |
| Blocking PR that is actually correct | Low | High | Always provide override: `# vibe-ignore: [rule-id]` comment escape hatch |

---

## 16. Success Metrics

### Technical KPIs
- [ ] Zero false-positive BLOCKERs on 10 known-clean PRs (fixture set)
- [ ] Catches 100% of known architecture violations in fixture set (12 violation types)
- [ ] Fast-path completes in < 3s for PRs up to 50 files
- [ ] Fix suggestions are syntactically valid (parseable) for 95%+ of BLOCKER findings

### Developer Experience KPIs
- [ ] PR review comment posted within 90 seconds of PR open
- [ ] Developer can understand and fix a BLOCKER in < 5 minutes from report
- [ ] < 5% of reviews trigger the `# vibe-ignore` escape hatch (low false positive rate)
- [ ] Blueprint init-wizard generates a usable Blueprint in < 2 minutes

### Knowledge System KPIs
- [ ] Weekly knowledge update adds 3–10 new entries automatically
- [ ] Agent cites KB entries in 50%+ of HIGH/BLOCKER findings
- [ ] New OWASP advisory reflected in security rules within 7 days of publication

---

*End of PROJECT-detail.md*
