# SECOND-KNOWLEDGE-BRAIN.md

**The Living Knowledge Base of vibe-production-readiness-agent**
Auto-updated by `knowledge-updater` agent | Version-controlled | Append-only
Last Crawl: 2025-06-01 | Total Entries: 20 (Initial Seed)

> **How this file works**: This file is the agent's long-term memory on software architecture, security, and production best practices. It grows automatically as the knowledge-updater crawls authoritative sources (Martin Fowler, OWASP, Clean Architecture literature, security advisories). The agent references entries here when explaining *why* a finding is a violation — turning enforcement into education.

---

## Table of Contents

- [Domain Keyword Index](#domain-keyword-index)
- [Entries by Category](#entries-by-category)
  - [Clean Architecture & DDD](#clean-architecture--ddd)
  - [Security Best Practices](#security-best-practices)
  - [Operational Readiness](#operational-readiness)
  - [Logic & Code Quality](#logic--code-quality)
  - [Node.js Production Patterns](#nodejs-production-patterns)
  - [Python Production Patterns](#python-production-patterns)

---

## Domain Keyword Index

**clean architecture**: [KB-2025-06-01-001], [KB-2025-06-01-002], [KB-2025-06-01-003], [KB-2025-06-01-004]
**dependency rule**: [KB-2025-06-01-001], [KB-2025-06-01-002]
**hexagonal architecture**: [KB-2025-06-01-003]
**domain-driven design**: [KB-2025-06-01-004], [KB-2025-06-01-005]
**error handling**: [KB-2025-06-01-006], [KB-2025-06-01-007], [KB-2025-06-01-016]
**security**: [KB-2025-06-01-006], [KB-2025-06-01-007], [KB-2025-06-01-008], [KB-2025-06-01-009]
**owasp**: [KB-2025-06-01-007], [KB-2025-06-01-008], [KB-2025-06-01-009]
**logging**: [KB-2025-06-01-010], [KB-2025-06-01-011]
**operational**: [KB-2025-06-01-010], [KB-2025-06-01-011], [KB-2025-06-01-012], [KB-2025-06-01-013]
**node.js**: [KB-2025-06-01-014], [KB-2025-06-01-015], [KB-2025-06-01-016]
**async patterns**: [KB-2025-06-01-015], [KB-2025-06-01-016]
**rate limiting**: [KB-2025-06-01-012], [KB-2025-06-01-013]
**python**: [KB-2025-06-01-017], [KB-2025-06-01-018]

---

## Entries by Category

---

# CLEAN ARCHITECTURE & DDD

---

## [2025-06-01] [KB-2025-06-01-001] Book — "Clean Architecture" (Robert C. Martin)

**Authors**: Robert C. Martin (Uncle Bob)
**Source**: Book — Clean Architecture: A Craftsman's Guide to Software Structure and Design (2017)
**URL**: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
**Relevance Score**: 1.0
**Categories**: layer-violation-detector, blueprint-parser

### Summary
Robert C. Martin's Clean Architecture defines a set of architectural constraints whose primary goal is the separation of concerns through layering. The architecture organizes code into concentric rings: Entities (innermost), Use Cases, Interface Adapters, and Frameworks & Drivers (outermost). The central rule — the Dependency Rule — states that source code dependencies must point exclusively inward. Nothing in an inner circle should know about something in an outer circle. This means: the Domain/Entity layer must not reference the database, the web framework, or any external tool. Violations of this rule create tight coupling between business logic and implementation details, making the system hard to test, hard to change, and impossible to reason about independently.

### Key Findings
- **The Dependency Rule** is the single most important constraint: inner layers NEVER import from outer layers
- Domain/Entity layer with zero external dependencies is the gold standard — can be tested with pure unit tests, no mocks
- Use Case layer orchestrates entities; it defines interfaces (ports) that Infrastructure implements
- The "screaming architecture" principle: the directory structure should reveal the business domain, not the framework
- Infrastructure concerns (DB, HTTP, file system) belong in the outermost layer only
- A Domain layer that imports from a persistence framework (TypeORM, Prisma, Mongoose) is a BLOCKER violation
- Test coverage naturally improves when architecture is clean — inner layers have no external dependencies to mock

### Applicability
- Component: layer-violation-detector — primary reference for all BLOCKER architecture violations
- Component: blueprint-parser — ALLOWED and FORBIDDEN dependency rules encode the Dependency Rule
- Component: report-generator — cite this entry when explaining WHY a layer violation is a BLOCKER

### Citation
`Martin, R.C. (2017). Clean Architecture: A Craftsman's Guide to Software Structure and Design. Prentice Hall.`

---

## [2025-06-01] [KB-2025-06-01-002] Article — "The Clean Architecture" (blog.cleancoder.com)

**Authors**: Robert C. Martin
**Source**: blog.cleancoder.com
**URL**: https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
**Relevance Score**: 1.0
**Categories**: layer-violation-detector, blueprint-parser

### Summary
This foundational blog post synthesizes and unifies several architectural patterns (Hexagonal Architecture, Onion Architecture, BCE) under the Clean Architecture umbrella. The post introduces the iconic concentric-circle diagram that has become the standard visual representation of the architecture. Key practical insight: the boundary between layers is enforced via interfaces and dependency injection. The outer layer creates concrete implementations that satisfy interfaces defined in the inner layer — never the reverse. A critical consequence: the database is a detail. Switching from PostgreSQL to MongoDB should require changes only in the Infrastructure layer, with zero changes to Domain or Application logic.

### Key Findings
- Interfaces (ports) in the inner layer, implementations (adapters) in the outer layer — this is the correct boundary crossing pattern
- "The database is a detail" — if your Domain layer references any ORM class, the architecture is violated
- Controller → Use Case interface → Use Case implementation is the correct Presentation → Application flow
- Entities should have no framework imports — no `@Entity()`, no `@Column()` decorators (use data mappers instead)
- Crossing the boundary inward: pass simple data structures (DTOs), not domain objects, to outer layers

### Applicability
- Component: layer-violation-detector — when Application imports ORM directly (instead of Repository interface), cite this entry
- Component: blueprint-parser — `approved_external_dependencies.domain: []` enforces "no framework in Domain"
- Enhancement: Add specific check for ORM decorators (`@Entity`, `@Column`, `@Document`) in Domain layer files

### Citation
`Martin, R.C. (2012). The Clean Architecture. blog.cleancoder.com.`

---

## [2025-06-01] [KB-2025-06-01-003] Article — "Hexagonal Architecture" (Alistair Cockburn)

**Authors**: Alistair Cockburn
**Source**: alistair.cockburn.us
**URL**: https://alistair.cockburn.us/hexagonal-architecture/
**Relevance Score**: 0.95
**Categories**: blueprint-parser, layer-violation-detector

### Summary
Hexagonal Architecture (also called Ports and Adapters) was defined by Alistair Cockburn in 2005. It addresses the same core problem as Clean Architecture but provides more concrete vocabulary: the application has a core (business logic) that communicates with the outside world via "ports" (interfaces) and "adapters" (implementations). Inbound adapters drive the application (HTTP controllers, CLI, test suites). Outbound adapters are driven by the application (database, email, payment gateway). The key symmetry: any inbound or outbound adapter can be swapped without changing the application core. This is the architecture pattern most commonly used with NestJS and modern TypeScript backends.

### Key Findings
- "Primary/Driving adapters" (HTTP, CLI, tests) → Application core via input ports
- "Secondary/Driven adapters" (DB, email, external APIs) are called by the core via output port interfaces
- A REST controller is just one inbound adapter — the use case has no knowledge of HTTP
- Repository interfaces belong in the core (domain/application); implementations belong in adapters (infrastructure)
- A NestJS `@Controller` importing a `@InjectRepository()` TypeORM repo is a Hexagonal Architecture violation — should inject a use case instead

### Applicability
- Component: blueprint-parser → BLUEPRINT-nodejs-hexagonal.md is based entirely on this pattern
- Component: layer-violation-detector — Presentation layer calling TypeORM directly = outbound adapter in the wrong place
- Enhancement: Add NestJS-specific checks: `@Controller` importing `@InjectRepository` = BLOCKER

### Citation
`Cockburn, A. (2005). Hexagonal Architecture. alistair.cockburn.us.`

---

## [2025-06-01] [KB-2025-06-01-004] Article — "Domain-Driven Design" (Martin Fowler)

**Authors**: Martin Fowler
**Source**: martinfowler.com
**URL**: https://martinfowler.com/tags/domain%20driven%20design.html
**Relevance Score**: 0.90
**Categories**: blueprint-parser, layer-violation-detector

### Summary
Domain-Driven Design (DDD), as synthesized by Martin Fowler from Eric Evans' work, organizes software around the business domain. Key tactical patterns: Entities (objects with identity), Value Objects (immutable, identity-less), Aggregates (cluster of entities with a root), Domain Services (business logic that doesn't belong to an entity), Repositories (abstract data access), and Domain Events (notifications of state changes). The crucial production-readiness insight: Domain Events should be raised by the domain layer and dispatched by the Application layer — NOT by the Infrastructure layer. A common AI-generated violation is a repository implementation directly publishing domain events, bypassing the Application orchestration layer.

### Key Findings
- Aggregates define transaction boundaries — never modify two aggregates in one transaction
- Value Objects must be immutable — any mutation returns a new instance
- Domain Services contain business logic that spans multiple entities — not Infrastructure concerns
- Repository interfaces in Domain/Application; implementations in Infrastructure
- Domain Events raised in Domain, dispatched in Application, handled by Infrastructure — this is the correct flow
- **Common AI-generated violation**: Service directly calling `this.eventEmitter.emit(event)` from Domain layer

### Applicability
- Component: layer-violation-detector — Domain layer importing EventEmitter or MessageBus = BLOCKER
- Component: logic-defect-scanner — detect direct event emission from domain entities as HIGH finding
- Enhancement: Add check for `this.eventEmitter` or `EventBus.publish()` calls inside Domain layer files

### Citation
`Fowler, M. (2024). Domain-Driven Design. martinfowler.com tag aggregator.`

---

## [2025-06-01] [KB-2025-06-01-005] Article — "Anemic Domain Model" Anti-Pattern (Martin Fowler)

**Authors**: Martin Fowler
**Source**: martinfowler.com
**URL**: https://martinfowler.com/bliki/AnemicDomainModel.html
**Relevance Score**: 0.85
**Categories**: layer-violation-detector, logic-defect-scanner

### Summary
The Anemic Domain Model is a common anti-pattern where domain objects (entities) are plain data containers with no behavior, and all business logic is placed in service classes. This is the predominant pattern in AI-generated code because AI tends to generate CRUD-style services. The problem: business rules scattered across service classes instead of encapsulated in the domain objects they govern. This leads to inconsistent enforcement, duplication, and difficulty tracing where a business rule lives. The architecture symptom: Domain layer has only `@Entity` data classes; all logic is in `src/services/` (which itself imports from `src/repositories/` directly).

### Key Findings
- Anemic domain is not a Clean Architecture violation per se, but it IS a maintainability BLOCKER over time
- Signal: Service class has >5 methods that manipulate the same Entity type = logic should be on the Entity
- AI generators almost always produce Anemic Domain Model — this is a predictable pattern to detect
- Detection heuristic: Entity class with only getters/setters and a Service class with all the validation logic
- Remediation: Move validation logic into Entity's factory method or domain method

### Applicability
- Component: logic-defect-scanner — add LOW/MEDIUM finding when Domain Entity has zero business logic methods but Service class has many
- Enhancement (Phase 2): LLM prompt specifically checking for Anemic Domain pattern in changed Domain files

### Citation
`Fowler, M. (2003). Anemic Domain Model. martinfowler.com/bliki/AnemicDomainModel.html`

---

# SECURITY BEST PRACTICES

---

## [2025-06-01] [KB-2025-06-01-006] OWASP Cheat Sheet — Error Handling

**Authors**: OWASP Foundation
**Source**: OWASP Cheat Sheet Series
**URL**: https://cheatsheetseries.owasp.org/cheatsheets/Error_Handling_Cheat_Sheet.html
**Relevance Score**: 1.0
**Categories**: security-scanner, logic-defect-scanner

### Summary
The OWASP Error Handling Cheat Sheet defines best practices for handling errors without leaking sensitive information to attackers. The core principle: error messages presented to users must NEVER contain implementation details — stack traces, class names, file paths, SQL query content, or internal identifiers. These details are invaluable to attackers for reconnaissance. The correct pattern is a two-channel approach: (1) return a user-safe generic error to the client, and (2) log the full error details server-side with a correlation ID. The correlation ID allows developers to trace the full error without exposing it externally. Raw exception exposure is one of the most common vulnerabilities in AI-generated backends.

### Key Findings
- `res.json(err)` or `res.json(error)` is a BLOCKER — serializes Error object including stack trace to HTTP response
- Never include: stack traces, file paths, line numbers, SQL queries, internal IDs in HTTP responses
- Correct pattern: `res.status(500).json({ error: { code: 'ERR_INTERNAL', message: 'An error occurred', correlationId: uuid() } })`
- Log the full error server-side: `logger.error({ correlationId, error: err.stack, context })`
- Distinguish: operational errors (expected, like validation) vs programmer errors (unexpected, like null reference)
- Operational errors CAN have descriptive messages; programmer errors should always use generic messages

### Applicability
- Component: security-scanner — `raw-error-to-client` rule is directly based on this cheat sheet
- Component: report-generator — cite this entry for all `raw-error-to-client` BLOCKER findings
- Enhancement: Detect `JSON.stringify(error)` in response context as equivalent violation

### Citation
`OWASP Foundation. (2024). Error Handling Cheat Sheet. cheatsheetseries.owasp.org.`

---

## [2025-06-01] [KB-2025-06-01-007] OWASP Top 10 — 2021 Edition

**Authors**: OWASP Foundation
**Source**: OWASP Top 10 2021
**URL**: https://owasp.org/Top10/
**Relevance Score**: 1.0
**Categories**: security-scanner

### Summary
The OWASP Top 10 is the definitive list of the most critical web application security risks. The 2021 edition introduced important changes: A01 Broken Access Control (moved to #1 — most prevalent), A02 Cryptographic Failures (secrets/data exposure), A03 Injection (SQL, NoSQL, command injection), A04 Insecure Design (architecture-level security flaws), A05 Security Misconfiguration, A07 Identification and Authentication Failures, A09 Security Logging and Monitoring Failures. Of these, the agent's security scanner targets: A01 (missing auth guards), A02 (hardcoded secrets), A03 (SQL injection via string interpolation), A05 (CORS wildcard, debug routes), A09 (sensitive data in logs).

### Key Findings
- A01 Broken Access Control: missing `@Guard()` / auth middleware on sensitive endpoints — LLM-detected
- A02 Cryptographic Failures: hardcoded API keys, passwords, connection strings in source — regex-detected
- A03 Injection: string interpolation in SQL queries with request data — regex + AST detected
- A05 Security Misconfiguration: CORS `*`, debug routes, default credentials — regex-detected
- A09 Logging Failures: sensitive fields in log statements — regex-detected
- OWASP estimates 94% of applications tested had some form of Broken Access Control

### Applicability
- Component: security-scanner — maps each OWASP category to specific detection rules
- Component: report-generator — classify findings by OWASP category in addition to severity
- Enhancement: Add OWASP category tag to all security findings in report output

### Citation
`OWASP Foundation. (2021). OWASP Top Ten. owasp.org/Top10/`

---

## [2025-06-01] [KB-2025-06-01-008] OWASP Cheat Sheet — Authentication

**Authors**: OWASP Foundation
**Source**: OWASP Cheat Sheet Series
**URL**: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
**Relevance Score**: 0.92
**Categories**: security-scanner

### Summary
The OWASP Authentication Cheat Sheet defines requirements for secure authentication implementations. Key production-readiness rules: Authentication endpoints must implement rate limiting (prevent brute force); failed login responses must not reveal whether the username or password was incorrect (prevents user enumeration); session tokens must be invalidated on logout; password reset tokens must be single-use and time-limited; JWT tokens must be verified for signature AND expiry. Common AI-generated violations: login endpoints with no rate limiting, password reset that doesn't invalidate existing tokens, JWT verification that only checks signature but not expiry.

### Key Findings
- Rate limiting on `/login`, `/register`, `/reset-password` is mandatory — missing is a HIGH severity finding
- "Username not found" vs "Password incorrect" distinction is a user enumeration vulnerability — always return the same message
- JWT verification must check BOTH `verify(token, secret)` (signature) AND `exp` claim (expiry) — many AI implementations only check signature
- Password reset token: must be invalidated after use; must expire in ≤ 1 hour
- Session fixation: regenerate session ID after successful login

### Applicability
- Component: security-scanner — add check for missing rate limiting on auth routes (LLM-assisted)
- Component: security-scanner — add check for JWT verification that doesn't check expiry (AST: `jwt.decode()` without `jwt.verify()`)
- Enhancement: Add specific check for same error message in login handler (user enumeration prevention)

### Citation
`OWASP Foundation. (2024). Authentication Cheat Sheet. cheatsheetseries.owasp.org.`

---

## [2025-06-01] [KB-2025-06-01-009] OWASP Cheat Sheet — Secrets Management

**Authors**: OWASP Foundation
**Source**: OWASP Cheat Sheet Series
**URL**: https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
**Relevance Score**: 0.95
**Categories**: security-scanner

### Summary
The OWASP Secrets Management Cheat Sheet defines how to prevent secret leakage in source code and infrastructure. Hardcoded secrets (API keys, database passwords, JWT secrets, OAuth tokens) in source code are one of the most common and impactful vulnerabilities in production systems. Secret scanning is mandatory in any CI/CD pipeline. The cheat sheet recommends: secrets stored in environment variables or dedicated secret management systems (Vault, AWS Secrets Manager); `.env` files never committed to version control; secret rotation procedures; audit logging for secret access. A special concern for AI-generated code: AI assistants often insert placeholder secrets that look real (e.g., `SECRET_KEY = "mysecretkey123"`) and developers forget to replace them.

### Key Findings
- Common secret patterns to detect: `api_key = "..."`, `password = "..."`, `SECRET = "..."`, connection strings with embedded credentials
- AI-generated placeholder secrets are often weak but real-looking: `jwt_secret = "my-super-secret-jwt-key"` — flag these
- `.env` files committed to git = BLOCKER (check `.gitignore` as part of review)
- `process.env.SECRET || "fallback-value"` is a production risk if the fallback is weak
- GitHub secret scanning is free and should be enabled — agent can remind teams to enable it

### Applicability
- Component: security-scanner — `hardcoded-secret` rule with 15+ patterns covers this cheat sheet
- Enhancement: Add check for `process.env.X || 'default-secret'` pattern — weak fallback = MEDIUM finding
- Enhancement: Check if `.gitignore` includes `.env` when `.env` file is detected in diff

### Citation
`OWASP Foundation. (2024). Secrets Management Cheat Sheet. cheatsheetseries.owasp.org.`

---

# OPERATIONAL READINESS

---

## [2025-06-01] [KB-2025-06-01-010] Article — "Production Logging Best Practices"

**Authors**: Charity Majors (Honeycomb)
**Source**: charity.wtf blog
**URL**: https://charity.wtf/2019/08/02/engineering-effectiveness-and-observability/
**Relevance Score**: 0.88
**Categories**: operational-scanner

### Summary
Charity Majors, co-founder of Honeycomb and observability expert, defines logging best practices for production systems. Key principle: log for debuggability, not for compliance. Every log event should be structured (JSON), contain a trace/correlation ID, and represent a meaningful state transition — not just "entered function X". Noise pollution — high-frequency, low-information logs — is one of the most damaging anti-patterns in production systems. The favicon.ico problem is a canonical example: static asset requests logged at the same level as business events make it impossible to find real issues in logs. Log sampling, log filtering, and log levels are all tools to manage signal-to-noise ratio.

### Key Findings
- **Noise requests** (favicon.ico, robots.txt, health checks, static assets) should be filtered BEFORE the logger middleware
- Log level discipline: DEBUG logs must never appear in production (LOG_LEVEL=debug in prod config = HIGH severity)
- Structured logging (JSON) is mandatory for machine-parseable logs — string concatenation logs are MEDIUM finding
- Correlation/trace IDs in every log line enable distributed tracing — their absence makes debugging nearly impossible
- Health check endpoints logging at INFO level = noise; they should be at TRACE/DEBUG or silenced entirely
- Never log: PII (email, phone, SSN), credentials, payment details — these create GDPR/PCI compliance liabilities

### Applicability
- Component: operational-scanner — `middleware-order` check directly implements the noise filter advice
- Component: security-scanner — `sensitive-data-logged` rule covers PII/credential logging
- Enhancement: Add check for health check endpoint logging at INFO level (should be TRACE or silenced)

### Citation
`Majors, C. (2019). Engineering Effectiveness and Observability. charity.wtf.`

---

## [2025-06-01] [KB-2025-06-01-011] Checklist — "Production Readiness Checklist" (Node.js)

**Authors**: Goldberg, Y. et al. (Node.js Best Practices community)
**Source**: github.com/goldbergyoni/nodebestpractices
**URL**: https://github.com/goldbergyoni/nodebestpractices#6-security-best-practices
**Relevance Score**: 0.97
**Categories**: operational-scanner, security-scanner

### Summary
The Node.js Best Practices repository (35,000+ GitHub stars) is the most comprehensive production readiness guide for Node.js applications. Key operational sections relevant to this agent: Use a process manager (PM2, systemd) — never run `node server.js` in production; Set NODE_ENV=production — enables framework optimizations; Use `--max-old-space-size` to prevent OOM crashes; Implement graceful shutdown (handle SIGTERM); Never use synchronous fs methods in request paths; Set body parser size limits; Implement circuit breakers for external service calls; Use `helmet` middleware for security headers; Enable `cors` with an allowlist, not wildcard.

### Key Findings
- `fs.readFileSync` in a request handler = HIGH operational finding — blocks the event loop
- Missing `bodyParser.json({ limit: '10mb' })` = MEDIUM — allows arbitrarily large payloads
- No graceful shutdown handler (`process.on('SIGTERM')`) = MEDIUM — causes request drops on deploy
- Missing `helmet()` middleware = MEDIUM — exposes server fingerprinting and XSS vectors
- `cors({ origin: '*' })` in non-public APIs = HIGH security finding
- Missing `express-rate-limit` on public endpoints = HIGH — enables brute force and DoS

### Applicability
- Component: operational-scanner — `sync-io-in-request-path`, `missing-body-size-limit` rules from this checklist
- Component: security-scanner — `cors-wildcard-production` rule from this checklist
- Enhancement: Add `missing-helmet-middleware` check for Express/Fastify applications
- Enhancement: Add `missing-graceful-shutdown` check when server startup code is in diff

### Citation
`Goldberg, Y. et al. (2024). Node.js Best Practices. github.com/goldbergyoni/nodebestpractices`

---

## [2025-06-01] [KB-2025-06-01-012] Article — "Rate Limiting Strategies" (Martin Fowler)

**Authors**: Martin Fowler
**Source**: martinfowler.com
**URL**: https://martinfowler.com/articles/patterns-of-distributed-systems/rate-limiter.html
**Relevance Score**: 0.88
**Categories**: operational-scanner

### Summary
Rate limiting is a foundational operational safety mechanism that prevents both malicious abuse and accidental overload from degrading system availability. Martin Fowler's Patterns of Distributed Systems covers four rate limiting algorithms: Fixed Window (simplest, allows burst at window boundary), Sliding Window Log (accurate but memory-intensive), Token Bucket (allows controlled bursting), and Leaky Bucket (smooths traffic). For web API authentication endpoints, a strict Fixed Window or Sliding Window is appropriate. For general API endpoints, Token Bucket (via Redis) provides the best balance of accuracy and burst tolerance. The absence of rate limiting on authentication and registration endpoints is classified as a security vulnerability by OWASP (A07).

### Key Findings
- Auth endpoints (`/login`, `/register`, `/forgot-password`) without rate limiting = HIGH severity finding
- Rate limit configuration belongs in middleware, not inside controller logic
- Token Bucket (Redis-backed) is the production standard for distributed systems — `express-rate-limit` with Redis store
- Return `Retry-After` header on 429 responses — clients can implement correct backoff
- Rate limit should apply per-IP for unauthenticated routes, per-user-ID for authenticated routes
- Missing rate limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`) reduces API usability

### Applicability
- Component: operational-scanner / security-scanner — add `missing-rate-limit-on-auth` LLM-based check
- Enhancement: Check for `express-rate-limit` or `fastify-rate-limit` import when auth routes are in diff

### Citation
`Fowler, M. (2024). Rate Limiter. Patterns of Distributed Systems. martinfowler.com.`

---

## [2025-06-01] [KB-2025-06-01-013] Article — "Health Check Patterns"

**Authors**: Martin Fowler
**Source**: martinfowler.com
**URL**: https://martinfowler.com/articles/patterns-of-distributed-systems/health-check.html
**Relevance Score**: 0.90
**Categories**: operational-scanner

### Summary
Health check endpoints are used by load balancers and container orchestrators (Kubernetes liveness/readiness probes) to determine if a service instance is available. A critical pattern: health checks must be fast and lightweight. A health check that queries the database for "is the DB alive?" will cause a cascade failure: if the DB slows down, health checks pile up, triggering load balancer failover and amplifying the original problem. The correct pattern: `/health/live` returns 200 immediately (process is alive); `/health/ready` checks essential dependencies but with a very short timeout (< 100ms). Never run application-level business logic in a health check.

### Key Findings
- Health check doing a `SELECT 1` DB query = HIGH operational finding if no timeout is set
- Health check doing business logic (counting records, joining tables) = BLOCKER operational finding
- Liveness vs Readiness: separate endpoints (`/live`, `/ready`) have different purposes — conflating them causes Kubernetes to kill healthy pods
- Health check endpoints should NOT be logged (they fire every 5–30 seconds in production)
- Health check response time should be < 100ms — if DB query takes > 100ms, it reveals a DB problem, not a service problem

### Applicability
- Component: operational-scanner — add `health-check-db-query` LLM-based check (detect DB calls inside health endpoint handler)
- Enhancement: Add check for health check endpoint missing a query timeout

### Citation
`Fowler, M. (2024). Health Check API. Patterns of Distributed Systems. martinfowler.com.`

---

# LOGIC & CODE QUALITY

---

## [2025-06-01] [KB-2025-06-01-019] Article — "JavaScript Async/Await Pitfalls"

**Authors**: Various (MDN Web Docs + Async Patterns community)
**Source**: MDN Web Docs + async best practices community
**URL**: https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Asynchronous/Promises
**Relevance Score**: 0.92
**Categories**: logic-defect-scanner

### Summary
JavaScript's `async/await` syntax, while dramatically improving code readability over raw Promises, introduces a new class of subtle bugs. Missing `await` on an async operation is the most common: the function call returns a Promise, not the resolved value, leading to incorrect comparisons (comparing a Promise object to a string is always falsy), silent failures, and race conditions. `try/catch` blocks around `await` calls that don't handle rejection lead to unhandled promise rejections crashing Node.js (since Node 15, unhandled rejections terminate the process). Parallel vs sequential patterns matter for performance: `await a(); await b()` is sequential; `await Promise.all([a(), b()])` is parallel.

### Key Findings
- `const user = getUser(id)` (missing await) assigns a Promise to `user` — all subsequent operations silently fail
- `if (user.email)` where `user` is a Promise will always be truthy — no error thrown, logic is wrong
- `await` inside `forEach` does NOT work as expected — use `for...of` or `Promise.all(array.map())`
- Empty `catch(e) {}` suppresses unhandled rejection — the Node.js process thinks the error was handled
- `Promise.all` fails fast on first rejection — use `Promise.allSettled` when individual failures are acceptable

### Applicability
- Component: logic-defect-scanner — `missing-await` AST check is the highest-value rule from this source
- Component: logic-defect-scanner — add `await-in-foreach` check (HIGH: `arr.forEach(async () => { await ... })`)
- Enhancement: Add `promise-all-vs-settled` advisory when multiple independent awaits are found in sequence

### Citation
`MDN Web Docs. (2024). Using Promises. developer.mozilla.org.`

---

## [2025-06-01] [KB-2025-06-01-020] Article — "Defensive Programming: Null Safety"

**Authors**: Multiple contributors
**Source**: Software Engineering community (Martin Fowler, TypeScript handbook)
**URL**: https://www.typescriptlang.org/docs/handbook/2/narrowing.html
**Relevance Score**: 0.85
**Categories**: logic-defect-scanner

### Summary
Null reference errors (accessing a property on `null` or `undefined`) remain one of the most common runtime errors in production JavaScript/TypeScript systems, despite TypeScript's type system. AI-generated code frequently generates optimistic code that assumes happy-path inputs. In production, external inputs (API responses, database results, user input) are always potentially null/undefined. TypeScript `strict` mode with `strictNullChecks: true` catches many of these at compile time, but runtime null checks on external system boundaries (HTTP request bodies, DB query results) are still necessary. The `??` (nullish coalescing) and `?.` (optional chaining) operators are preferred over verbose null checks.

### Key Findings
- External inputs (`req.body`, `req.params`, API responses) must always be treated as potentially null/undefined at runtime
- TypeScript `strict: true` (including `strictNullChecks`) should be non-negotiable — flag if absent in `tsconfig.json`
- `const result = await db.findOne(id); result.email` without null check = HIGH runtime risk
- `?.` and `??` operators prevent null reference but can silently hide missing data — validate presence before use for critical fields
- Zod/Yup schema validation at HTTP boundary is the best practice for request body validation

### Applicability
- Component: logic-defect-scanner — add check for missing null check after `findOne`/`findById` DB calls
- Enhancement: Check `tsconfig.json` for `strict: true` in changed files; flag if absent

### Citation
`TypeScript Team. (2024). Narrowing. TypeScript Handbook. typescriptlang.org.`

---

# NODE.JS PRODUCTION PATTERNS

---

## [2025-06-01] [KB-2025-06-01-014] Article — "Node.js Event Loop Best Practices"

**Authors**: Bert Belder (libuv author), Node.js Foundation
**Source**: nodejs.org official docs
**URL**: https://nodejs.org/en/docs/guides/event-loop-timers-and-nexttick
**Relevance Score**: 0.93
**Categories**: operational-scanner, logic-defect-scanner

### Summary
Node.js uses a single-threaded event loop for non-blocking I/O. The fundamental performance constraint: any synchronous CPU-bound operation that takes > 1-2ms will block the event loop and delay all other requests. This includes: synchronous file I/O (`fs.readFileSync`, `fs.writeFileSync`), large JSON serialization/deserialization, cryptographic operations (use `crypto.randomBytes` async version), tight loops over large arrays, and synchronous child process execution. In production, a single request that blocks the event loop for 100ms means all other requests wait 100ms. This is one of the most common performance problems in AI-generated Node.js backends that were initially tested with low concurrency.

### Key Findings
- `fs.readFileSync` in a request handler = HIGH performance blocker — use `fs.promises.readFile`
- `JSON.parse(largeString)` is synchronous — for payloads > 1MB, consider streaming parsers
- `crypto.randomBytes(32)` has both sync and async versions — always use async in request paths
- `child_process.execSync` in a request handler = CRITICAL blocking operation
- Worker threads are the correct solution for CPU-intensive operations (image processing, CSV parsing)

### Applicability
- Component: operational-scanner — `sync-io-in-request-path` rule covers all sync operations
- Enhancement: Add `child-process-sync-in-request` check (BLOCKER: `execSync`, `spawnSync` in controller)
- Enhancement: Add `large-json-parse-sync` advisory for JSON.parse in request paths

### Citation
`Node.js Foundation. (2024). The Node.js Event Loop. nodejs.org/en/docs/guides/event-loop-timers-and-nexttick`

---

## [2025-06-01] [KB-2025-06-01-015] Article — "Graceful Shutdown in Node.js"

**Authors**: Snyk Engineering Blog
**Source**: snyk.io/blog
**URL**: https://snyk.io/blog/10-node-js-security-best-practices/
**Relevance Score**: 0.87
**Categories**: operational-scanner

### Summary
Graceful shutdown is a production requirement for zero-downtime deployments. When Kubernetes or a load balancer sends `SIGTERM` to shut down a pod, the application should: stop accepting new connections, complete in-flight requests (with a timeout), close database connections cleanly, and then exit. Without a graceful shutdown handler, deploying a new version drops all in-flight requests. AI-generated Node.js servers almost never implement graceful shutdown. The pattern: `process.on('SIGTERM', () => { server.close(() => { db.end(); process.exit(0); }); })`.

### Key Findings
- Missing `process.on('SIGTERM', ...)` in server startup code = MEDIUM operational finding
- Kubernetes readiness probe + graceful shutdown must be coordinated for zero-downtime deploys
- Database connection pool must be explicitly closed on shutdown — not doing so causes connection leaks
- Set a shutdown timeout (10-30s) after which `process.exit(1)` is called — prevents hanging forever
- `server.close()` stops accepting new connections but lets existing ones finish — this is correct behavior

### Applicability
- Component: operational-scanner — add `missing-graceful-shutdown` check when server init code is in diff
- Enhancement: Add specific check for missing `db.end()` / `pool.end()` in SIGTERM handler

### Citation
`Snyk Engineering. (2024). 10 Node.js Security Best Practices. snyk.io/blog.`

---

## [2025-06-01] [KB-2025-06-01-016] Article — "Error Handling in Express.js"

**Authors**: Express.js Documentation
**Source**: expressjs.com
**URL**: https://expressjs.com/en/guide/error-handling.html
**Relevance Score**: 0.95
**Categories**: logic-defect-scanner, security-scanner

### Summary
Express.js has specific error handling patterns that, when implemented incorrectly, result in either unhandled errors crashing the server or sensitive error details leaking to clients. The correct pattern: a centralized error handler middleware registered as the last middleware (`app.use((err, req, res, next) => {...})`). Without this, unhandled route errors result in Express's default error page which includes the full stack trace. Async route handlers must call `next(err)` or use a try/catch wrapper — Express does not automatically catch unhandled promise rejections in route handlers (though Express 5 adds this). The `err.expose` property convention allows differentiating between operational errors (safe to expose) and programmer errors (must be hidden).

### Key Findings
- Express error handler must have 4 parameters: `(err, req, res, next)` — a 3-param version is treated as regular middleware and never called for errors
- Missing global error handler = BLOCKER — stack traces exposed via Express default error page
- Async route handlers without `try/catch` + `next(err)` = HIGH in Express 4 (promise rejections are silent)
- `res.status(500).json({ error: err.message })` — `err.message` may contain internal details; prefer generic message
- Never call `next(err)` AND `res.json()` in the same handler — causes "headers already sent" error

### Applicability
- Component: logic-defect-scanner — add `missing-express-error-handler` check (detect Express app setup without `(err, req, res, next)` handler)
- Component: security-scanner — `err.message` in HTTP response = MEDIUM finding (may leak internals)
- Enhancement: Add check for async route handlers missing error handling in Express 4

### Citation
`Express.js. (2024). Error Handling Guide. expressjs.com/en/guide/error-handling.html`

---

# PYTHON PRODUCTION PATTERNS

---

## [2025-06-01] [KB-2025-06-01-017] Article — "FastAPI Production Best Practices"

**Authors**: Sebastián Ramírez (FastAPI creator)
**Source**: FastAPI Documentation
**URL**: https://fastapi.tiangolo.com/tutorial/handling-errors/
**Relevance Score**: 0.90
**Categories**: security-scanner, operational-scanner (Python)

### Summary
FastAPI, while being one of the most developer-friendly Python web frameworks, requires careful configuration for production use. Key production-readiness requirements: use `HTTPException` for expected errors (never raise raw Python exceptions that expose implementation details); configure exception handlers for unhandled exceptions to prevent stack trace exposure; use Pydantic models for ALL request body validation — not manual type checking; set `docs_url=None` and `redoc_url=None` in production (disable auto-generated API docs which expose the entire API surface); use `lifespan` for startup/shutdown events (replaces deprecated `on_startup`/`on_shutdown`).

### Key Findings
- `raise Exception("internal error")` in a FastAPI route = BLOCKER — exposes raw exception to client as 500 with detail
- Missing `@app.exception_handler(Exception)` = BLOCKER — uncaught exceptions reveal stack trace
- `app = FastAPI(docs_url='/docs')` in production config = HIGH — exposes API documentation publicly
- Pydantic validation at the route level replaces manual `if not body.field:` checks
- Missing `uvicorn --workers` configuration uses single worker — not production-safe

### Applicability
- Component: security-scanner (Python) — add `raw-exception-fastapi` check for `raise Exception(...)` in route handlers
- Component: operational-scanner (Python) — add `fastapi-docs-enabled-production` check
- Enhancement: Python Blueprint template should include FastAPI-specific production rules

### Citation
`Ramírez, S. (2024). Handling Errors. FastAPI Documentation. fastapi.tiangolo.com.`

---

## [2025-06-01] [KB-2025-06-01-018] Article — "Python Async Best Practices"

**Authors**: Python Software Foundation + asyncio community
**Source**: Python asyncio documentation
**URL**: https://docs.python.org/3/library/asyncio-task.html
**Relevance Score**: 0.87
**Categories**: logic-defect-scanner (Python)

### Summary
Python's `asyncio` and `async/await` syntax share many of the same pitfalls as JavaScript's async model. The most common production issues: calling a coroutine without `await` (returns a coroutine object, not the result — Python 3.11+ emits a `RuntimeWarning` but doesn't error); blocking the event loop with synchronous operations (synchronous DB calls, `time.sleep()`, blocking file I/O in async context); unhandled task exceptions in `asyncio.create_task()` (task exceptions are silently swallowed unless the task result is awaited or an exception handler is set). FastAPI specifically uses `asyncio` throughout — any blocking call in an async route handler blocks all other requests.

### Key Findings
- `result = some_coroutine()` without `await` = HIGH — assigns coroutine object, not result; Python may warn but doesn't error
- `time.sleep()` in an async route handler blocks the entire event loop — use `await asyncio.sleep()`
- `asyncio.create_task(coro)` exceptions are silently swallowed — add `task.add_done_callback(handle_exception)`
- Synchronous database calls (`psycopg2`, `sqlite3`) in async context block the event loop — use `asyncpg`, `aiosqlite`
- `asyncio.run()` inside an already-running event loop raises `RuntimeError` — common in Jupyter/test environments

### Applicability
- Component: logic-defect-scanner (Python) — `missing-await-python` check: detect coroutine calls without await in async functions
- Component: logic-defect-scanner (Python) — `sync-sleep-in-async` check: detect `time.sleep()` in `async def` functions
- Enhancement: Python sidecar should detect synchronous DB driver imports in async FastAPI routes

### Citation
`Python Software Foundation. (2024). asyncio — Asynchronous I/O. Python 3.12 Documentation.`

---

## 📅 Update Log

| Date | Entries Added | Crawl Sources | Triggered By |
|------|--------------|---------------|-------------|
| 2025-06-01 | 20 (initial seed) | Manual curation | Project initialization |

---

## 🔍 Upcoming Crawl Targets

*(Scheduled for next knowledge-updater run)*

- [ ] OWASP blog — new advisories since 2025-05-01
- [ ] Node.js security advisory DB — new CVEs
- [ ] martinfowler.com/bliki — new articles since 2025-05-01
- [ ] NestJS CHANGELOG — v11.x changes and best practices
- [ ] FastAPI changelog — new security features
- [ ] arXiv cs.SE — architecture and code quality papers, last 7 days

---

*This file is maintained automatically by the knowledge-updater agent. Do not edit manually except for the "Upcoming Crawl Targets" section. All entries are append-only.*
