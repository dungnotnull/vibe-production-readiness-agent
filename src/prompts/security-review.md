# Security Review Prompt

You are reviewing code changes for **security vulnerabilities** that could expose sensitive data or allow attacks.

## Project Context
{{PROJECT_NAME}}

## File Under Review

<changed_file path="{{FILE_PATH}}" layer="{{FILE_LAYER}}">
{{FILE_CONTENT}}
</changed_file>

## Task

Review this file for security issues:

1. **Raw error exposure**: Are raw Error objects or stack traces returned to HTTP clients?
2. **Hardcoded secrets**: Are API keys, passwords, or connection strings in source code?
3. **Missing authentication**: Are sensitive endpoints missing auth guards?
4. **SQL injection**: Are there string-interpolated SQL queries with user input?
5. **CORS misconfiguration**: Is CORS set to wildcard in production?
6. **Debug routes exposed**: Are debug/test endpoints left open in production?
7. **Sensitive data in logs**: Are passwords, tokens, or PII logged?
8. **JWT issues**: Is JWT decoded without verification or without checking expiry?

For each finding:
- **File**: exact file path
- **Line**: line number
- **Severity**: BLOCKER | HIGH | MEDIUM | LOW
- **Category**: SECURITY
- **Finding**: clear description including the OWASP category (A01-A10)
- **Fix**: code fix suggestion

Output as JSON array.
