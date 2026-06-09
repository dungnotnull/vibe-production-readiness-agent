/**
 * Security Rules - Security pattern definitions
 * Used by SecurityScanner for regex-based detection
 */

import type { RuleDefinition } from '../types';

export const SECURITY_RULES: RuleDefinition[] = [
  {
    id: 'raw-error-to-client',
    name: 'Raw Error Exposed to Client',
    category: 'SECURITY',
    severity: 'BLOCKER',
    detection: {
      type: 'regex',
      patterns: [
        'res\\.json\\(\\s*err\\s*\\)',
        'res\\.send\\(\\s*error\\.stack\\s*\\)',
        'res\\.json\\(\\s*error\\s*\\)',
      ],
      fileScope: 'presentation',
    },
    message: 'Raw Error object sent to HTTP client. Leaks stack traces and internal details.',
    fixTemplate: 'return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } });',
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
        '(?:api[_-]?key|apikey)\\s*[:=]\\s*["\'][^\'"]{8,}["\']',
        '(?:password|passwd|pwd)\\s*[:=]\\s*["\'][^\'"]{4,}["\']',
        '(?:secret|token)\\s*[:=]\\s*["\'][^\'"]{8,}["\']',
        '(?:connection[_-]?string)\\s*[:=]\\s*["\'][^\'"]{10,}["\']',
        '(?:mongodb(?:\\+srv)?:\\/\\/|postgres(?:ql)?:\\/\\/|mysql:\\/\\/|redis:\\/\\/)[^\\s"\' ]+',
        'AKIA[0-9A-Z]{16}',
        'sk-[a-zA-Z0-9]{20,}',
      ],
    },
    message: 'Hardcoded secret detected. Use environment variables or secret management.',
    fixTemplate: 'Move the secret to an environment variable: process.env.SECRET_NAME',
    references: ['[KB-2025-06-01-009]'],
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
        '(?:query|execute|raw)\\s*\\(\\s*[`\'"][^`\'"]*\\$\\{',
        'SELECT.*FROM.*\\$\\{',
        'INSERT.*INTO.*\\$\\{',
      ],
    },
    message: 'SQL injection risk: string interpolation in SQL query.',
    fixTemplate: 'Use parameterized queries: query("SELECT * FROM users WHERE id = $1", [userId])',
    references: ['[KB-2025-06-01-007]'],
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
        'cors\\(\\s*\\{\\s*origin\\s*:\\s*["\']\\*["\']',
        'cors\\(\\s*["\']\\*["\']\\s*\\)',
      ],
    },
    message: 'CORS configured as origin: "*" in production.',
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
        'app\\.(get|post|use)\\s*\\(\\s*["\']\\/debug',
        'app\\.(get|post|use)\\s*\\(\\s*["\']\\/__dev__',
      ],
    },
    message: 'Debug route exposed in production code.',
    fixTemplate: 'if (process.env.NODE_ENV !== "production") { app.get("/debug", ...); }',
    references: ['[KB-2025-06-01-007]'],
    enabled: true,
  },
  {
    id: 'sensitive-data-logged',
    name: 'Sensitive Data in Log Statement',
    category: 'SECURITY',
    severity: 'HIGH',
    detection: {
      type: 'regex',
      patterns: [
        'console\\.log\\(.*(?:password|token|secret|api[_-]?key)',
        'logger\\.\\w+\\(.*(?:password|token|secret|api[_-]?key)',
      ],
    },
    message: 'Sensitive data appears in log statement.',
    fixTemplate: 'Redact sensitive fields before logging.',
    references: ['[KB-2025-06-01-009]'],
    enabled: true,
  },
  {
    id: 'missing-auth-guard',
    name: 'Missing Authentication Guard',
    category: 'SECURITY',
    severity: 'HIGH',
    detection: { type: 'llm', check: 'missingAuthGuard' },
    message: 'Sensitive endpoint may be missing authentication/authorization middleware.',
    fixTemplate: 'Add auth guard: @UseGuards(AuthGuard) or app.use("/api", authMiddleware)',
    references: ['[KB-2025-06-01-008]'],
    enabled: true,
  },
  {
    id: 'jwt-without-expiry-check',
    name: 'JWT Verification Without Expiry Check',
    category: 'SECURITY',
    severity: 'HIGH',
    detection: {
      type: 'regex',
      patterns: [
        'jwt\\.decode\\(',
      ],
    },
    message: 'JWT is decoded without verification. Use jwt.verify() which checks exp claim.',
    fixTemplate: 'Use jwt.verify(token, secret) which checks exp claim by default.',
    references: ['[KB-2025-06-01-008]'],
    enabled: true,
  },
];