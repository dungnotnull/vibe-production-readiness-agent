# Logic Review Prompt

You are reviewing code changes for **logic defects** that could cause bugs in production.

## Project Context
{{PROJECT_NAME}}

## File Under Review

<changed_file path="{{FILE_PATH}}" layer="{{FILE_LAYER}}">
{{FILE_CONTENT}}
</changed_file>

## Flagged AST Findings
The following issues were detected by static analysis. Confirm or dismiss each:

{{AST_FLAGS}}

## Task

Review this file for logic defects:

1. **Missing await**: Are async functions called without await?
2. **Empty catch blocks**: Are errors being silently swallowed?
3. **Off-by-one errors**: Are there issues in pagination, array slicing, or date range logic?
4. **Missing null checks**: Are external inputs used without null/undefined checks?
5. **Race conditions**: Is there concurrent access to shared mutable state?
6. **Error handling gaps**: Are there unhandled promise rejections or missing error boundaries?

For each finding:
- **File**: exact file path
- **Line**: line number
- **Severity**: BLOCKER | HIGH | MEDIUM | LOW
- **Category**: LOGIC
- **Finding**: clear description
- **Fix**: code fix suggestion

Output as JSON array.
