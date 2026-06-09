/**
 * Security Scanner — Detect security vulnerabilities in code
 * Uses regex patterns for fast detection + AST for deeper analysis
 */

import type { ChangedFile, Finding, LayerName, RuleDefinition } from '../../types';

// ============================================================================
// Built-in Security Patterns
// ============================================================================

const SECURITY_RULES: RuleDefinition[] = [
  {
    id: 'raw-error-to-client',
    name: 'Raw Error Exposed to Client',
    category: 'SECURITY',
    severity: 'BLOCKER',
    detection: {
      type: 'regex',
      patterns: [
        /res\.json\(\s*err\s*\)/,
        /res\.send\(\s*error\.stack\s*\)/,
        /res\.json\(\s*error\s*\)/,
        /res\.status\(500\)\.json\(\s*err\s*\)/,
        /res\.end\(\s*error\.stack\s*\)/,
      ],
      fileScope: 'presentation',
    },
    message: 'Raw Error object sent to HTTP client. Leaks stack traces and internal details to attackers.',
    fixTemplate:
      'return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } });',
    references: ['[KB-2025-06-01-006]'],
    enabled: true,
  },
  {
    id: 'hardcoded-secret',
    name: 'Hardcoded Secret in Source Code',
    category: 'SECURITY',
    severity: 'BLOCKER',
    detection: {
      type: 'regex',
      patterns: [
        /(?:api[_-]?key|apikey|api[_-]?secret)\s*[:=]\s*['"][^'"]{8,}['"]/i,
        /(?:password|passwd|pwd)\s*[:=]\s*['"][^'"]{4,}['"]/i,
        /(?:secret|token|auth[_-]?token)\s*[:=]\s*['"][^'"]{8,}['"]/i,
        /(?:connection[_-]?string|conn[_-]?str|database_url)\s*[:=]\s*['"][^'"]{10,}['"]/i,
        /(?:mongodb(?:\+srv)?:\/\/|postgres(?:ql)?:\/\/|mysql:\/\/|redis:\/\/)[^\s'"]+/,
        /jwt[_-]?secret\s*[:=]\s*['"][^'"]{8,}['"]/i,
        /AKIA[0-9A-Z]{16}/, // AWS Access Key ID pattern
        /sk-[a-zA-Z0-9]{20,}/, // OpenAI / Anthropic API key pattern
      ],
    },
    message: 'Hardcoded secret detected in source code. Use environment variables or secret management.',
    fixTemplate: 'Move the secret to an environment variable: process.env.SECRET_NAME',
    references: ['[KB-2025-06-01-009]'],
    enabled: true,
  },
  {
    id: 'cors-wildcard-production',
    name: 'CORS Wildcard in Production',
    category: 'SECURITY',
    severity: 'HIGH',
    detection: {
      type: 'regex',
      patterns: [
        /cors\(\s*\{\s*origin\s*:\s*['"]\*['"]/,
        /cors\(\s*['"]\*['"]\s*\)/,
        /Access-Control-Allow-Origin\s*:\s*['"]\*['"]/,
      ],
    },
    message: 'CORS configured as origin: "*" in production. Allows any domain to access the API.',
    fixTemplate: 'cors({ origin: process.env.ALLOWED_ORIGINS?.split(",") || [] })',
    references: ['[KB-2025-06-01-007]'],
    enabled: true,
  },
  {
    id: 'debug-route-exposed',
    name: 'Debug Route Exposed in Production',
    category: 'SECURITY',
    severity: 'HIGH',
    detection: {
      type: 'regex',
      patterns: [
        /app\.(get|post|put|delete|use)\s*\(\s*['"]\/debug/i,
        /app\.(get|post|put|delete|use)\s*\(\s*['"]\/__dev__/i,
        /app\.(get|post|put|delete|use)\s*\(\s*['"]\/test/i,
        /router\.(get|post|put|delete)\s*\(\s*['"]\/debug/i,
      ],
    },
    message: 'Debug/test route exposed in production code. Remove or guard behind authentication.',
    fixTemplate: 'Remove debug routes or guard with: if (process.env.NODE_ENV !== "production") { ... }',
    references: ['[KB-2025-06-01-007]'],
    enabled: true,
  },
  {
    id: 'sql-injection-risk',
    name: 'SQL Injection Risk via String Interpolation',
    category: 'SECURITY',
    severity: 'BLOCKER',
    detection: {
      type: 'regex',
      patterns: [
        /(?:query|execute|raw)\s*\(\s*[`'"][^`'"]*\$\{/,
        /(?:query|execute|raw)\s*\(\s*[`'"][^`'"]*\+.*\+/,
        /SELECT.*FROM.*\$\{/,
        /INSERT.*INTO.*\$\{/,
        /UPDATE.*SET.*\$\{/,
        /DELETE.*FROM.*\$\{/,
      ],
    },
    message: 'SQL injection risk: string interpolation used in SQL query. Use parameterized queries.',
    fixTemplate: 'Use parameterized queries: query("SELECT * FROM users WHERE id = $1", [userId])',
    references: ['[KB-2025-06-01-007]'],
    enabled: true,
  },
  {
    id: 'sensitive-data-logged',
    name: 'Sensitive Data in Console/Log Statement',
    category: 'SECURITY',
    severity: 'HIGH',
    detection: {
      type: 'regex',
      patterns: [
        /console\.log\(.*(?:password|token|secret|api[_-]?key|credit[_-]?card|ssn)/i,
        /logger\.\w+\(.*(?:password|token|secret|api[_-]?key)/i,
      ],
    },
    message: 'Sensitive data (password, token, secret) appears in log statement. Redact before logging.',
    fixTemplate: 'Redact sensitive fields: logger.info({ userId: user.id }); // never log passwords or tokens',
    references: ['[KB-2025-06-01-009]'],
    enabled: true,
  },
];

export class SecurityScanner {
  private rules: RuleDefinition[];

  constructor(customRules?: RuleDefinition[]) {
    // Merge built-in rules with custom rules (custom overrides on ID conflict)
    this.rules = this.mergeRules(SECURITY_RULES, customRules);
  }

  /**
   * Scan changed files for security vulnerabilities
   */
  scan(changedFiles: ChangedFile[]): Finding[] {
    const findings: Finding[] = [];

    for (const file of changedFiles) {
      if (file.status === 'deleted') continue;

      // Use patch for diff-mode, fullContent for full analysis
      const content = file.fullContent || file.patch;
      if (!content) continue;

      for (const rule of this.rules) {
        if (!rule.enabled) continue;
        if (rule.detection.type !== 'regex') continue; // AST/LLM rules handled elsewhere

        // Check file scope
        if (rule.detection.fileScope && file.layer !== rule.detection.fileScope) continue;

        const patterns = rule.detection.patterns;
        if (!patterns) continue;

        const lines = content.split('\n');
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];

          for (const pattern of patterns) {
            const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
            if (regex.test(line)) {
              findings.push({
                id: `sec-${rule.id}-${file.path}-${i + 1}`,
                ruleId: rule.id,
                severity: rule.severity,
                category: rule.category,
                file: file.path,
                line: i + 1,
                finding: `${rule.name}: ${rule.message}`,
                fix: rule.fixTemplate,
                reference: rule.references?.[0],
                source: 'REGEX',
                suppressed: false,
              });
              // Only one finding per rule per line
              break;
            }
          }
        }
      }
    }

    return findings;
  }

  /**
   * Merge built-in rules with custom rules. Custom rules take precedence on ID conflict.
   */
  private mergeRules(builtIn: RuleDefinition[], custom?: RuleDefinition[]): RuleDefinition[] {
    if (!custom || custom.length === 0) return builtIn;

    const ruleMap = new Map<string, RuleDefinition>();
    for (const rule of builtIn) {
      ruleMap.set(rule.id, rule);
    }
    for (const rule of custom) {
      ruleMap.set(rule.id, rule); // Custom overrides built-in
    }

    return Array.from(ruleMap.values());
  }

  /**
   * Get all security rule definitions
   */
  getRules(): RuleDefinition[] {
    return this.rules;
  }
}
