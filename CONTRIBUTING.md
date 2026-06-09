# Contributing to vibe-production-readiness-agent

Thank you for your interest in contributing! This document provides guidelines for contributing.

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/your-username/vibe-production-readiness-agent.git`
3. Install dependencies: `npm install && pip install -r requirements.txt`
4. Build: `npm run build`
5. Run: `npm run agent -- review --dir ./src`

## Development Workflow

1. Create a feature branch: `git checkout -b feature/my-feature`
2. Make your changes
3. Ensure TypeScript compiles: `npm run typecheck`
4. Run the agent on your changes: `npm run agent -- review --diff ./my-changes.diff`
5. Commit with conventional commits: `feat: add X`, `fix: resolve Y`

## Adding Custom Rules

Rules are defined in `src/rules/` as TypeScript objects. Each rule has:

- `id`: Unique identifier (kebab-case)
- `name`: Human-readable name
- `category`: One of `ARCHITECTURE`, `LOGIC`, `SECURITY`, `OPERATIONAL`
- `severity`: `BLOCKER`, `HIGH`, `MEDIUM`, or `LOW`
- `detection`: Method and patterns for detecting the issue
- `message`: Description of the finding
- `fixTemplate`: Suggested fix (optional)

Example:
```typescript
{
  id: 'my-custom-rule',
  name: 'My Custom Rule',
  category: 'SECURITY',
  severity: 'HIGH',
  detection: { type: 'regex', patterns: ['my\\.pattern\\('] },
  message: 'Description of the issue',
  fixTemplate: 'How to fix it',
  enabled: true,
}
```

## Adding Blueprint Templates

1. Create a new file in `src/blueprints/BLUEPRINT-<name>.md`
2. Follow the YAML schema in `PROJECT-detail.md §4.2`
3. Include all required fields: name, architectureStyle, layers, customRules

## Code Style

- TypeScript strict mode (`strict: true`)
- Single quotes for strings
- Trailing commas
- 100 character line width
- No `console.log` in production code (use logger)

## Reporting Issues

- Use GitHub Issues
- Include: Node.js version, OS, command run, expected vs actual behavior
- For false positives: include the Blueprint, file content, and finding details
