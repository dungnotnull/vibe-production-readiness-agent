# Architecture Review Prompt

You are reviewing code changes for **architecture violations** against the project's Architecture Blueprint.

## Blueprint

<blueprint>
{{BLUEPRINT}}
</blueprint>

## File Under Review

<changed_file path="{{FILE_PATH}}" layer="{{FILE_LAYER}}">
{{FILE_CONTENT}}
</changed_file>

## Relevant Import Graph

<imports>
{{IMPORT_GRAPH}}
</imports>

## Task

Analyze this file for architecture violations:

1. **Layer boundary violations**: Does this file import from a forbidden layer?
2. **Forbidden external dependencies**: Does this file use packages not approved for its layer?
3. **Framework decorators in wrong layer**: Are there ORM decorators in Domain entities?
4. **Anemic domain model**: Does a Domain entity have zero business logic methods?

For each finding, provide:
- **File**: exact file path
- **Line**: line number
- **Severity**: BLOCKER | HIGH | MEDIUM | LOW
- **Category**: ARCHITECTURE
- **Finding**: clear description of why this violates the Blueprint
- **Fix**: ready-to-apply code fix

Output as JSON array. Be precise. Do not flag valid patterns as violations.
