/**
 * Rule Engine — Load and merge all rule definitions
 * Blueprint custom rules override built-in rules on ID conflict
 */

import type { RuleDefinition, FindingCategory } from '../types';
import { ARCHITECTURE_RULES } from './architecture-rules';
import { SECURITY_RULES } from './security-rules';
import { LOGIC_RULES } from './logic-rules';
import { OPERATIONAL_RULES } from './operational-rules';

export class RuleEngine {
  private rules: Map<string, RuleDefinition>;

  constructor(customRules?: RuleDefinition[]) {
    this.rules = new Map();

    // Load built-in rules
    const allBuiltIn = [
      ...ARCHITECTURE_RULES,
      ...SECURITY_RULES,
      ...LOGIC_RULES,
      ...OPERATIONAL_RULES,
    ];

    for (const rule of allBuiltIn) {
      this.rules.set(rule.id, rule);
    }

    // Merge custom rules (override on ID conflict)
    if (customRules) {
      for (const rule of customRules) {
        this.rules.set(rule.id, rule);
      }
    }
  }

  getRules(): RuleDefinition[] {
    return Array.from(this.rules.values());
  }

  getRulesByCategory(category: FindingCategory): RuleDefinition[] {
    return this.getRules().filter((r) => r.category === category);
  }

  getRulesBySeverity(severity: string): RuleDefinition[] {
    return this.getRules().filter((r) => r.severity === severity);
  }

  getEnabledRules(): RuleDefinition[] {
    return this.getRules().filter((r) => r.enabled);
  }

  getRegexRules(): RuleDefinition[] {
    return this.getEnabledRules().filter((r) => r.detection.type === 'regex');
  }

  getAstRules(): RuleDefinition[] {
    return this.getEnabledRules().filter((r) => r.detection.type === 'ast');
  }

  getLlmRules(): RuleDefinition[] {
    return this.getEnabledRules().filter((r) => r.detection.type === 'llm');
  }

  getRule(id: string): RuleDefinition | undefined {
    return this.rules.get(id);
  }
}
