<div align="center">

# 🛡️ Vibe Production Readiness Agent

**AI-Powered Production Readiness Guardian**

*Detects architectural violations, logic defects, security leaks, and operational hygiene issues in code — before it reaches production.*

[![npm version](https://img.shields.io/badge/npm-0.1.0-blue.svg)](https://www.npmjs.com/package/vibe-production-readiness-agent)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6.svg?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22+-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[What It Does](#-what-it-does) • [Quick Start](#-quick-start) • [CLI Reference](#-cli-commands) • [How It Works](#-how-it-works) • [Detection Rules](#-detection-rules) • [Contributing](#-contributing)

</div>

---

## 🎯 The Problem

AI code generators (Cursor, Copilot, Claude Code) produce code that **works locally** but **breaks in production**. Traditional linters miss the deep structural issues that cause real outages.

| Issue | Linters | Human Review | **This Agent** |
|:------|:-------:|:------------:|:--------------:|
| Domain importing Infrastructure | ❌ | Sometimes | ✅ Detected instantly |
| Hardcoded secrets in source | ❌ | Often missed | ✅ Regex + AST scan |
| Missing `await` on async calls | ❌ | Hard to spot | ✅ AST-based detection |
| CORS wildcard in production | ❌ | Manual review | ✅ Pattern matching |
| Debug routes left open | ❌ | Easy to miss | ✅ Pattern matching |
| Raw error stack traces to clients | ❌ | Manual review | ✅ Regex detection |
| Middleware ordering issues | ❌ | Never checked | ✅ AST flow analysis |

---

## ✨ What It Does

`vibe-prod` scans your code against your project's **Architecture Blueprint** and a comprehensive rule engine with 34+ detection rules, catching issues that linters and human reviewers miss:

- **🏗️ Architecture Violations** — Domain importing Infrastructure, Presentation importing Database directly
- **🔒 Security Leaks** — Raw errors to clients, hardcoded secrets, SQL injection, CORS wildcards
- **🐛 Logic Defects** — Missing `await`, empty `catch` blocks, unreachable code, `console.log` in production
- **⚙️ Operational Issues** — Logger before noise filter, sync I/O in request handlers, missing body size limits

### Sample Output

```
$ vibe-prod review --dir ./src --blueprint ./ARCHITECTURE-BLUEPRINT.md

  ✗ Status: BLOCKED
  Files analyzed: 12 | Architectural Blueprint: Hexagonal Architecture

  +----------+-------+---------------------+
  | Severity | Count | Categories          |
  +----------+-------+---------------------+
  | BLOCKER  |   6   | SECURITY            |
  | HIGH     |   9   | LOGIC, SECURITY     |
  | MEDIUM   |  10   | LOGIC, OPERATIONAL   |
  +----------+-------+---------------------+

  Verdict: This PR contains BLOCKER issues that must be resolved before merging.
```

---

## 🚀 Quick Start

```bash
# 1. Clone and install
git clone https://github.com/dungnotnull/vibe-production-readiness-agent.git
cd vibe-production-readiness-agent
npm install

# 2. Build
npm run build

# 3. Review a directory (AST-only, no API key needed)
node dist/cli/index.js review --dir ./src --no-llm

# 4. Review with a Blueprint
node dist/cli/index.js review --dir ./src \
  --blueprint ./ARCHITECTURE-BLUEPRINT.md \
  --format json

# 5. Generate a Blueprint for your project
node dist/cli/index.js init-blueprint --dir ./src

# 6. CI mode (exit 1 on BLOCKER)
node dist/cli/index.js review --dir ./src --ci --fail-on BLOCKER
```

### With LLM Deep Review

```bash
# Set your API key (optional — AST-only mode works without it)
export ANTHROPIC_API_KEY=sk-ant-...

# Review with LLM-assisted deep analysis
node dist/cli/index.js review --dir ./src \
  --blueprint ./ARCHITECTURE-BLUEPRINT.md \
  --format markdown
```

---

## 💻 CLI Commands

| Command | Description |
|:--------|:------------|
| `review --pr 42` | Review a GitHub Pull Request |
| `review --diff ./changes.diff` | Review a local diff file |
| `review --dir ./src` | Review an entire directory |
| `review --ci --fail-on BLOCKER` | CI mode: exit 1 on BLOCKER findings |
| `init-blueprint --dir ./src` | Auto-generate Blueprint from project structure |
| `update-knowledge` | Crawl and update the knowledge base |

### Review Options

| Option | Description | Default |
|:-------|:------------|:--------|
| `--blueprint <path>` | Path to Architecture Blueprint file | Auto-detect |
| `--format <fmt>` | Output format: `markdown`, `json`, `github-annotation`, `sarif` | `markdown` |
| `--no-llm` | Skip LLM deep path (AST + rules only, no API key needed) | `false` |
| `--ci` | CI mode: exit with error code on findings at `--fail-on` severity | `false` |
| `--fail-on <sev...>` | Severities that cause CI failure (e.g. `BLOCKER HIGH`) | `BLOCKER` |
| `--filter <cat...>` | Filter to specific categories: `ARCHITECTURE`, `LOGIC`, `SECURITY`, `OPERATIONAL` | All |

---

## 🔍 How It Works

```
Code Input (PR diff / directory / local diff)
       │
       ▼
┌───────────────────┐     ┌───────────────────┐
│  BLUEPRINT PARSER  │────▶│  LAYER RESOLVER    │
│  (YAML / MD)       │     │  (file → layer)    │
└───────────────────┘     └───────────────────┘
       │                         │
       ▼                         ▼
┌───────────────────┐     ┌───────────────────┐
│    FAST PATH       │     │    DEEP PATH       │
│   (AST + Rules)    │     │   (LLM-Assisted)   │
│   < 3 seconds      │     │   (Claude API)     │
│                    │     │                     │
│  • Import Graph    │     │  • Architecture     │
│  • Security Scan   │     │  • Logic review     │
│  • Logic Scanner    │     │  • Security review  │
│  • Operational Scan │     │  • Fix generation   │
└───────────────────┘     └───────────────────┘
       │                         │
       ▼                         ▼
┌───────────────────────────────────────┐
│        FINDING AGGREGATOR              │
│  Merge + Deduplicate + Rank by Severity │
└───────────────────────────────────────┘
       │
       ▼
┌───────────────────────────────────────┐
│        REPORT GENERATOR                │
│  Markdown / JSON / SARIF / GitHub     │
│  Status: APPROVED / WARNINGS / BLOCKED │
└───────────────────────────────────────┘
```

**Fast Path** (always runs, no API key needed):
- Import graph layer violations
- Hardcoded secrets (12+ regex patterns)
- SQL injection patterns
- CORS wildcards, debug routes
- Missing `await`, empty `catch`, `console.log`
- Sync I/O in request handlers, missing body size limits
- Middleware order issues

**Deep Path** (optional, requires `ANTHROPIC_API_KEY`):
- Architecture violation reasoning (why, not just what)
- Missing auth guard detection on endpoints
- Race condition analysis
- Fix suggestion generation

---

## 🏛️ Architecture Blueprint

The Blueprint is a YAML/Markdown file committed to your repo that declares your project's architecture. Unlike generic linters, **this agent enforces YOUR decisions**:

```yaml
# ARCHITECTURE-BLUEPRINT.md
name: "My Project"
architectureStyle: "hexagonal"

layers:
  domain:
    paths: ["src/domain/**"]
    allowedImportsFrom: []
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "src/controllers/**"
    forbiddenExternals:
      - "typeorm"
      - "express"

  application:
    paths: ["src/application/**", "src/use-cases/**"]
    allowedImportsFrom:
      - "src/domain/**"
    forbiddenImportsFrom:
      - "src/infrastructure/**"

  infrastructure:
    paths: ["src/infrastructure/**"]
    allowedImportsFrom:
      - "src/domain/**"
      - "src/application/**"
    forbiddenImportsFrom: []

  presentation:
    paths: ["src/controllers/**", "src/routes/**"]
    allowedImportsFrom:
      - "src/application/**"
    forbiddenImportsFrom:
      - "src/domain/**"
      - "src/infrastructure/**"

customRules:
  - id: "no-raw-error-to-client"
    severity: "BLOCKER"
    pattern: "res\\.json\\(\\s*err\\s*\\)"
```

### Built-in Blueprint Templates

| Template | Architecture Style | Best For |
|:---------|:-------------------|:---------|
| `BLUEPRINT-nodejs-hexagonal.md` | Hexagonal | NestJS, Express APIs |
| `BLUEPRINT-python-ddd.md` | DDD | FastAPI, Django |
| `BLUEPRINT-nextjs-fullstack.md` | Custom | Next.js App Router |
| `BLUEPRINT-generic-clean.md` | Clean | Language-agnostic |

---

## 📏 Detection Rules

### 🔒 Security (BLOCKER / HIGH)

| Rule | Severity | Detection Method |
|:-----|:---------|:-----------------|
| Raw error to client | BLOCKER | `res.json(err)`, `res.send(error.stack)` |
| Hardcoded secrets | BLOCKER | API keys, passwords, connection strings, AWS keys |
| SQL injection | BLOCKER | String interpolation in SQL queries |
| CORS wildcard | HIGH | `cors({ origin: '*' })` |
| Debug routes exposed | HIGH | `/debug`, `/__dev__` endpoints |
| Sensitive data logged | HIGH | `console.log(password)`, `logger.info(token)` |
| Missing auth guard | HIGH | Sensitive endpoints without auth (LLM) |

### 🐛 Logic (HIGH / MEDIUM)

| Rule | Severity | Detection Method |
|:-----|:---------|:-----------------|
| Missing `await` | HIGH | Async calls without await |
| Empty `catch` | HIGH | `catch (e) {}` blocks |
| Silent error swallow | HIGH | Catch with only a comment |
| `console.log` in production | MEDIUM | Debug logging statements |
| Unreachable code | MEDIUM | Code after `return` / `throw` |

### 🏗️ Architecture (BLOCKER / HIGH)

| Rule | Severity | Detection Method |
|:-----|:---------|:-----------------|
| Domain imports Infrastructure | BLOCKER | Dependency Rule violation |
| ORM decorators in Domain | BLOCKER | `@Entity`, `@Column` in domain layer |
| Presentation imports Infrastructure | HIGH | Controller directly using DB |
| Anemic domain model | MEDIUM | Entity with no business methods |

### ⚙️ Operational (HIGH / MEDIUM)

| Rule | Severity | Detection Method |
|:-----|:---------|:-----------------|
| Sync I/O in request handler | HIGH | `fs.readFileSync`, `execSync` in controllers |
| Debug endpoint exposed | HIGH | `/debug` routes in production |
| Missing body size limit | MEDIUM | `express.json()` without `limit` |
| Logger before noise filter | MEDIUM | favicon.ico hitting app logs |
| Missing request timeout | MEDIUM | `server.listen()` without `setTimeout` |

---

## 🙅 Suppressing Findings

Suppress individual findings with inline comments:

```typescript
import { UserRepository } from '../../infrastructure/database/UserRepository'; // vibe-ignore: [domain-imports-infrastructure]
```

Or suppress all findings on a line:

```typescript
console.log('debug info'); // vibe-ignore: [*]
```

---

## 🔄 GitHub Integration

### GitHub Actions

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
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: npm ci && npm run build
      - name: Run Production Readiness Agent
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: node dist/cli/index.js review --dir ./src --ci --fail-on BLOCKER
```

### Webhook Mode (Self-Hosted)

```bash
# Start webhook server (listens on port 3000)
node dist/webhook/server.js
```

See [docs/self-hosted-setup.md](docs/self-hosted-setup.md) for full self-hosting instructions.

---

## 🧰 Technology Stack

| Layer | Technology | Purpose |
|:------|:-----------|:--------|
| Runtime | Node.js 22+ (TypeScript) | AST tooling, GitHub API |
| LLM | Anthropic Claude API | Semantic analysis, fix generation |
| AST (TS/JS) | ts-morph | Import extraction, code structure analysis |
| AST (Python) | Python `ast` module | Python import & defect detection |
| GitHub API | @octokit/rest | PR diff fetching, review comments |
| CLI | commander.js | Command-line interface |
| Validation | Zod | Blueprint schema validation |
| Webhook | Express.js | GitHub App webhook receiver |

---

## 📁 Project Structure

```
vibe-production-readiness-agent/
├── src/
│   ├── agents/
│   │   ├── orchestrator/             # Main ReAct loop
│   │   ├── blueprint-parser/         # Blueprint YAML parser + auto-detect
│   │   ├── import-graph-builder/     # Import dependency graph builder
│   │   ├── layer-violation-detector/ # Layer boundary checker
│   │   ├── security-scanner/         # Regex + AST security patterns
│   │   ├── logic-defect-scanner/     # Missing await, empty catch, etc.
│   │   ├── operational-scanner/      # Middleware order, sync I/O, etc.
│   │   ├── pr-diff-parser/           # GitHub PR + local diff parsing
│   │   ├── report-generator/         # Markdown + JSON + SARIF output
│   │   └── knowledge-updater/       # Knowledge base crawler
│   ├── rules/                        # Declarative rule definitions
│   ├── prompts/                      # LLM system prompts
│   ├── blueprints/                   # 4 built-in Blueprint templates
│   ├── tools/                        # LLM client, GitHub client, AST parser
│   ├── types/                        # Shared TypeScript types
│   ├── cli/                          # CLI entry point (commander.js)
│   ├── webhook/                      # Express webhook server
│   └── ui/dashboard/                 # Web dashboard (HTML)
├── tests/fixtures/                   # Sample violation & clean code files
├── action/                           # GitHub Action definition
├── docs/                             # Documentation
└── Dockerfile                        # Docker support
```

---

## 📊 Verification Results

The agent has been verified against comprehensive fixture files:

| Fixture Set | Files | Findings | BLOCKER | HIGH | MEDIUM |
|:------------|:-----:|:--------:|:--------:|:----:|:------:|
| Violation Fixtures (TS) | 12 | 25 | 6 | 9 | 10 |
| Clean Fixtures (TS) | 5 | 2 | 0 | 0 | 2 |
| Python Violations | 5 | 5 | 2 | 2 | 1 |

---

## 🤝 Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Adding a New Detection Rule

1. Add the rule definition to `src/rules/`
2. Create a fixture file in `tests/fixtures/sample-violations/`
3. Verify: `node dist/cli/index.js review --dir tests/fixtures/sample-violations`
4. Submit a PR

### Adding a Blueprint Template

1. Create `src/blueprints/BLUEPRINT-<name>.md`
2. Follow the YAML schema (see existing templates)
3. Include all required fields: name, architectureStyle, layers, customRules
4. Submit a PR

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

<div align="center">

**Built with care for production-ready code.**

*If this tool catches a BLOCKER before it reaches production, it did its job.* 🛡️

</div>
