# Rule Contribution Guide

## Adding a New Detection Rule

Rules live in `src/rules/`. Choose the appropriate file based on category:

| File | Category |
|------|----------|
| `architecture-rules.ts` | ARCHITECTURE — layer violations, dependency rules |
| `security-rules.ts` | SECURITY — secrets, injection, auth gaps |
| `logic-rules.ts` | LOGIC — async bugs, null checks, unreachable code |
| `operational-rules.ts` | OPERATIONAL — middleware order, health checks, rate limits |

## Rule Schema

```typescript
{
  id: 'my-new-rule',                    // kebab-case, unique
  name: 'Descriptive Rule Name',        // human-readable
  category: 'SECURITY',                // ARCHITECTURE | LOGIC | SECURITY | OPERATIONAL
  severity: 'HIGH',                     // BLOCKER | HIGH | MEDIUM | LOW
  detection: {
    type: 'regex',                      // regex | ast | llm | import-graph | middleware-order
    patterns: ['my\\.pattern\\('],      // for regex type
    check: 'myCheckName',               // for ast type
    fileScope: 'presentation',           // optional: only check files in this layer
  },
  message: 'What is wrong and why.',    // finding description
  fixTemplate: 'How to fix it.',        // optional: suggested fix
  references: ['[KB-2025-06-01-007]'], // KB citation
  enabled: true,                        // set false to disable
}
```

## Detection Types

### Regex (`type: 'regex'`)
For pattern-matching rules. Patterns are compiled to RegExp at runtime.

### AST (`type: 'ast'`)
For structural code analysis. Implement the check in the appropriate scanner.

### LLM (`type: 'llm'`)
For semantic analysis that requires understanding code intent. The LLM is prompted to detect these.

### Import Graph (`type: 'import-graph'`)
For layer boundary violations. Handled by the LayerViolationDetector.

### Middleware Order (`type: 'middleware-order'`)
For detecting incorrect middleware registration order. Handled by OperationalScanner.

## Testing Your Rule

1. Create a fixture file in `tests/fixtures/sample-violations/` that triggers your rule
2. Run the agent on the fixture: `npm run agent -- review --dir tests/fixtures/sample-violations`
3. Verify your rule appears in the output with the correct severity and message
4. Create a clean fixture in `tests/fixtures/sample-clean/` that should NOT trigger your rule
5. Verify the clean fixture produces no false positives

## Overriding Built-in Rules via Blueprint

Projects can override built-in rules by adding custom rules with matching IDs in their `ARCHITECTURE-BLUEPRINT.md`:

```yaml
customRules:
  - id: "cors-wildcard-production"      # Same ID overrides built-in
    severity: "MEDIUM"                   # Downgrade from HIGH to MEDIUM
    pattern: "cors\\(\\s*\\{\\s*origin\\s*:\\s*['\"]\\*['\"]"
    message: "CORS wildcard detected (overridden severity for this project)"
```

## Suppressing Findings

Developers can suppress individual findings with inline comments:

```typescript
import { UserRepository } from '../../infrastructure/db'; // vibe-ignore: [domain-imports-infrastructure]
```

The `# vibe-ignore: [rule-id]` syntax works for any rule.
