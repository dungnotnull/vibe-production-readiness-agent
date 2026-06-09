/**
 * Operational Scanner — Detect operational hygiene issues
 * Middleware order, sync I/O in request path, debug endpoints, health check issues
 */

import type { ChangedFile, Finding, LayerName, RuleDefinition } from '../../types';

const OPERATIONAL_RULES: RuleDefinition[] = [
  {
    id: 'sync-io-in-request-path',
    name: 'Synchronous I/O in request handler',
    category: 'OPERATIONAL',
    severity: 'HIGH',
    detection: {
      type: 'regex',
      patterns: [
        /readFileSync|writeFileSync|appendFileSync|copyFileSync/,
        /execSync|spawnSync/,
        /crypto\.randomBytes\(\d+\)/, // sync version (no callback)
      ],
      fileScope: 'presentation',
    },
    message: 'Synchronous I/O in request handler blocks the event loop. Use async alternatives.',
    fixTemplate: 'Use async alternatives: fs.promises.readFile, child_process.exec, crypto.randomBytes with callback',
    references: ['[KB-2025-06-01-014]'],
    enabled: true,
  },
  {
    id: 'missing-body-size-limit',
    name: 'Missing body size limit',
    category: 'OPERATIONAL',
    severity: 'MEDIUM',
    detection: {
      type: 'regex',
      patterns: [
        /express\.json\(\s*\)/,
        /bodyParser\.json\(\s*\)/,
        /express\.urlencoded\(\s*\{\s*extended\s*:/,
      ],
    },
    message: 'No body size limit configured. Allows arbitrarily large payloads which can cause DoS.',
    fixTemplate: 'express.json({ limit: "10kb" }) or bodyParser.json({ limit: "10kb" })',
    references: ['[KB-2025-06-01-011]'],
    enabled: true,
  },
  {
    id: 'debug-endpoint-exposed',
    name: 'Debug endpoint exposed',
    category: 'OPERATIONAL',
    severity: 'HIGH',
    detection: {
      type: 'regex',
      patterns: [
        /app\.(get|post|use)\s*\(\s*['"]\/(debug|__dev__|status|_health)/i,
        /router\.(get|post)\s*\(\s*['"]\/(debug|__dev__)/i,
      ],
    },
    message: 'Debug or status endpoint exposed. Remove or protect behind authentication in production.',
    fixTemplate: 'if (process.env.NODE_ENV !== "production") { app.get("/debug", ...); }',
    enabled: true,
  },
  {
    id: 'missing-request-timeout',
    name: 'Missing request timeout',
    category: 'OPERATIONAL',
    severity: 'MEDIUM',
    detection: {
      type: 'regex',
      patterns: [
        /server\.listen\(/,
        /app\.listen\(/,
      ],
    },
    message: 'HTTP server started without request timeout. Long-running requests can consume resources.',
    fixTemplate: 'server.setTimeout(30000); // 30 second timeout',
    references: ['[KB-2025-06-01-011]'],
    enabled: true,
  },
];

export class OperationalScanner {
  private rules: RuleDefinition[];

  constructor(customRules?: RuleDefinition[]) {
    this.rules = this.mergeRules(OPERATIONAL_RULES, customRules);
  }

  /**
   * Scan changed files for operational hygiene issues
   */
  scan(changedFiles: ChangedFile[]): Finding[] {
    const findings: Finding[] = [];

    for (const file of changedFiles) {
      if (file.status === 'deleted') continue;

      const content = file.fullContent || file.patch;
      if (!content) continue;

      // Check regex-based rules
      for (const rule of this.rules) {
        if (!rule.enabled) continue;
        if (rule.detection.type !== 'regex') continue;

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
                id: `ops-${rule.id}-${file.path}-${i + 1}`,
                ruleId: rule.id,
                severity: rule.severity,
                category: rule.category,
                file: file.path,
                line: i + 1,
                finding: rule.message,
                fix: rule.fixTemplate,
                reference: rule.references?.[0],
                source: 'REGEX',
                suppressed: false,
              });
              break;
            }
          }
        }
      }

      // Special check: middleware order (logger before noise filter)
      const middlewareFindings = this.checkMiddlewareOrder(file);
      findings.push(...middlewareFindings);
    }

    return findings;
  }

  /**
   * Check if logger middleware is registered before noise request filter
   */
  private checkMiddlewareOrder(file: ChangedFile): Finding[] {
    const content = file.fullContent || file.patch;
    if (!content) return [];

    const lines = content.split('\n');
    let loggerLine = -1;
    let noiseFilterLine = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Detect logger middleware registration
      if (
        line.match(/app\.use\([^)]*(?:logger|morgan|winston|pino|bunyan)/i) ||
        line.match(/app\.use\(\s*logger\s*\)/i)
      ) {
        if (loggerLine === -1) loggerLine = i + 1;
      }

      // Detect noise filter registration
      if (
        line.match(/favicon\.ico/i) ||
        line.match(/\.(ico|png|jpg|css|js|woff)/i) ||
        line.match(/robots\.txt/i) ||
        line.match(/noiseFilter|staticFilter|ignoreAssets/i)
      ) {
        if (noiseFilterLine === -1) noiseFilterLine = i + 1;
      }
    }

    // Logger found but noise filter is missing OR appears after logger
    if (loggerLine !== -1 && (noiseFilterLine === -1 || noiseFilterLine > loggerLine)) {
      return [
        {
          id: `ops-middleware-order-${file.path}`,
          ruleId: 'favicon-noise-filter',
          severity: 'MEDIUM',
          category: 'OPERATIONAL',
          file: file.path,
          line: loggerLine,
          finding:
            'Logger middleware registered before noise-request filter. ' +
            'Static asset requests (favicon.ico, robots.txt) will pollute application logs.',
          fix:
            'Register noise filter BEFORE logger middleware:\n' +
            'app.use((req, res, next) => {\n' +
            '  if (req.url.match(/\\.(ico|png|jpg|css|js|woff|woff2)$/) || req.url === \'/robots.txt\') {\n' +
            '    return res.status(204).end();\n' +
            '  }\n' +
            '  next();\n' +
            '});\n' +
            'app.use(logger); // After noise filter',
          reference: '[KB-2025-06-01-011]',
          source: 'AST',
          suppressed: false,
        },
      ];
    }

    return [];
  }

  private mergeRules(builtIn: RuleDefinition[], custom?: RuleDefinition[]): RuleDefinition[] {
    if (!custom || custom.length === 0) return builtIn;
    const ruleMap = new Map<string, RuleDefinition>();
    for (const rule of builtIn) ruleMap.set(rule.id, rule);
    for (const rule of custom) ruleMap.set(rule.id, rule);
    return Array.from(ruleMap.values());
  }

  getRules(): RuleDefinition[] {
    return this.rules;
  }
}
