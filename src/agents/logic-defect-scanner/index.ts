/**
 * Logic Defect Scanner — AST-based detection of logic issues
 * Detects: missing await, empty catch, silent error swallowing, unreachable code, console.log
 */

import { AstParser } from '../../tools/ast-parser';
import type { ChangedFile, Finding, RuleDefinition } from '../../types';

const LOGIC_RULES: RuleDefinition[] = [
  {
    id: 'missing-await',
    name: 'Missing await on async operation',
    category: 'LOGIC',
    severity: 'HIGH',
    detection: { type: 'ast', check: 'unawaitedAsyncCall' },
    message: 'Async function called without await. Result is a Promise, not the resolved value.',
    fixTemplate: "Add 'await' before the function call.",
    references: ['[KB-2025-06-01-019]'],
    enabled: true,
  },
  {
    id: 'empty-catch',
    name: 'Empty catch block',
    category: 'LOGIC',
    severity: 'HIGH',
    detection: { type: 'ast', check: 'emptyCatch' },
    message: 'Catch block with empty body. Errors are silently swallowed.',
    fixTemplate: 'Add error logging or rethrow: catch (err) { logger.error(err); throw err; }',
    references: ['[KB-2025-06-01-006]'],
    enabled: true,
  },
  {
    id: 'silent-error-swallow',
    name: 'Silent error swallowing',
    category: 'LOGIC',
    severity: 'HIGH',
    detection: { type: 'ast', check: 'silentErrorSwallow' },
    message: 'Catch block contains only a comment. Error is effectively swallowed.',
    fixTemplate: 'Add error handling: log, rethrow, or handle the error explicitly.',
    references: ['[KB-2025-06-01-006]'],
    enabled: true,
  },
  {
    id: 'console-log-production',
    name: 'console.log left in production code',
    category: 'LOGIC',
    severity: 'MEDIUM',
    detection: { type: 'ast', check: 'consoleLog' },
    message: 'console.log statement found. Use a proper logger in production.',
    fixTemplate: 'Replace with logger: logger.info(...), logger.debug(...)',
    references: ['[KB-2025-06-01-010]'],
    enabled: true,
  },
  {
    id: 'unreachable-code',
    name: 'Unreachable code after return/throw',
    category: 'LOGIC',
    severity: 'MEDIUM',
    detection: { type: 'ast', check: 'unreachableCode' },
    message: 'Code after return/throw statement is unreachable and will never execute.',
    fixTemplate: 'Remove the unreachable code or fix the control flow.',
    enabled: true,
  },
];

export class LogicDefectScanner {
  private astParser: AstParser;
  private rules: RuleDefinition[];

  constructor(customRules?: RuleDefinition[]) {
    this.astParser = new AstParser();
    this.rules = this.mergeRules(LOGIC_RULES, customRules);
  }

  /**
   * Scan changed files for logic defects
   */
  scan(changedFiles: ChangedFile[]): Finding[] {
    const findings: Finding[] = [];

    for (const file of changedFiles) {
      if (file.status === 'deleted') continue;

      const ext = file.path.split('.').pop()?.toLowerCase();
      if (!['ts', 'tsx', 'js', 'jsx', 'mjs'].includes(ext || '')) continue;

      const content = file.fullContent;
      if (!content) continue;

      // Detect missing await
      const missingAwait = this.astParser.detectMissingAwait(file.path, content);
      for (const item of missingAwait) {
        findings.push({
          id: `logic-missing-await-${file.path}-${item.line}`,
          ruleId: 'missing-await',
          severity: 'HIGH',
          category: 'LOGIC',
          file: file.path,
          line: item.line,
          finding: `Missing await on async operation: ${item.code.slice(0, 80)}`,
          fix: 'Add await before the async function call.',
          reference: '[KB-2025-06-01-019]',
          source: 'AST',
          suppressed: false,
        });
      }

      // Detect empty catch blocks
      const emptyCatches = this.astParser.detectEmptyCatch(file.path, content);
      for (const item of emptyCatches) {
        const isOnlyComment = item.code.includes('//') || item.code.includes('/*');
        findings.push({
          id: `logic-empty-catch-${file.path}-${item.line}`,
          ruleId: isOnlyComment ? 'silent-error-swallow' : 'empty-catch',
          severity: 'HIGH',
          category: 'LOGIC',
          file: file.path,
          line: item.line,
          finding: isOnlyComment
            ? `Silent error swallowing: catch block contains only a comment. ${item.code.slice(0, 80)}`
            : `Empty catch block: errors are silently swallowed. ${item.code.slice(0, 80)}`,
          fix: 'Add error logging or rethrow: catch (err) { logger.error(err); throw err; }',
          reference: '[KB-2025-06-01-006]',
          source: 'AST',
          suppressed: false,
        });
      }

      // Detect console.log
      const consoleLogs = this.astParser.detectConsoleLog(file.path, content);
      for (const item of consoleLogs) {
        findings.push({
          id: `logic-console-log-${file.path}-${item.line}`,
          ruleId: 'console-log-production',
          severity: 'MEDIUM',
          category: 'LOGIC',
          file: file.path,
          line: item.line,
          finding: 'console.log statement found. Use a proper logger in production.',
          fix: 'Replace with logger: logger.info(...), logger.debug(...)',
          reference: '[KB-2025-06-01-010]',
          source: 'AST',
          suppressed: false,
        });
      }

      // Detect unreachable code
      const unreachable = this.astParser.detectUnreachableCode(file.path, content);
      for (const item of unreachable) {
        findings.push({
          id: `logic-unreachable-${file.path}-${item.line}`,
          ruleId: 'unreachable-code',
          severity: 'MEDIUM',
          category: 'LOGIC',
          file: file.path,
          line: item.line,
          finding: `Unreachable code after return/throw: ${item.code.slice(0, 80)}`,
          fix: 'Remove the unreachable code or fix the control flow.',
          source: 'AST',
          suppressed: false,
        });
      }
    }

    this.astParser.cleanup();
    return findings;
  }

  /**
   * Scan Python files for logic defects (regex-based for now, sidecar in Phase 1+)
   */
  scanPython(changedFiles: ChangedFile[]): Finding[] {
    const findings: Finding[] = [];

    for (const file of changedFiles) {
      if (file.status === 'deleted') continue;
      if (!file.path.endsWith('.py')) continue;

      const content = file.fullContent;
      if (!content) continue;

      const lines = content.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // Detect missing await in Python async functions
        if (line.match(/^\s*(?:result|data|value|response)\s*=\s*\w+\(/) && !line.includes('await')) {
          // Heuristic: common variable names assigned from potentially async calls
          const funcName = line.match(/=\s*(\w+)\(/)?.[1];
          if (funcName && this.looksLikeAsyncPython(funcName)) {
            findings.push({
              id: `logic-py-missing-await-${file.path}-${i + 1}`,
              ruleId: 'missing-await',
              severity: 'HIGH',
              category: 'LOGIC',
              file: file.path,
              line: i + 1,
              finding: `Possible missing await in Python async function: ${line.trim().slice(0, 80)}`,
              fix: 'Add await before the async function call.',
              reference: '[KB-2025-06-01-018]',
              source: 'AST',
              suppressed: false,
            });
          }
        }

        // Detect empty except blocks
        if (line.match(/^\s*except\s/) && i + 1 < lines.length) {
          const nextLine = lines[i + 1];
          if (nextLine?.trim() === '' || nextLine?.trim() === 'pass') {
            findings.push({
              id: `logic-py-empty-except-${file.path}-${i + 1}`,
              ruleId: 'empty-catch',
              severity: 'HIGH',
              category: 'LOGIC',
              file: file.path,
              line: i + 1,
              finding: `Empty except block in Python: errors silently swallowed at line ${i + 1}`,
              fix: 'Add error handling: logger.error(...) or raise',
              reference: '[KB-2025-06-01-006]',
              source: 'AST',
              suppressed: false,
            });
          }
        }

        // Detect print() in production Python code
        if (line.match(/^\s*print\s*\(/)) {
          findings.push({
            id: `logic-py-print-${file.path}-${i + 1}`,
            ruleId: 'console-log-production',
            severity: 'MEDIUM',
            category: 'LOGIC',
            file: file.path,
            line: i + 1,
            finding: 'print() statement found. Use proper logging in production.',
            fix: 'Replace with: logger.info(...), logger.debug(...)',
            source: 'AST',
            suppressed: false,
          });
        }
      }
    }

    return findings;
  }

  /**
   * Heuristic: does a Python function name suggest async behavior?
   */
  private looksLikeAsyncPython(funcName: string): boolean {
    const asyncPatterns = /^(get|fetch|find|query|create|update|delete|save|load|read|write|send|request|execute|perform|handle|process|validate|await_|async_)/i;
    return asyncPatterns.test(funcName);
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
