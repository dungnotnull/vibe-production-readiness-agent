# ============================================================
# Project Architecture Blueprint — Python DDD (Domain-Driven Design)
# Template: BLUEPRINT-python-ddd.md
# Reviewed and approved by: [Team Lead Name]
# Last updated: [Date]
# ============================================================

name: "Python DDD Architecture"
architectureStyle: "ddd"

layers:
  domain:
    description: "Core business logic: aggregates, value objects, domain events, domain services. Pure Python, zero external dependencies."
    paths:
      - "src/domain/**"
      - "src/core/**"
      - "src/entities/**"
      - "domain/**"
      - "core/**"
    allowedImportsFrom: []
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - "src/api/**"
      - "infrastructure/**"
      - "adapters/**"
    forbiddenExternals:
      - "sqlalchemy"
      - "django"
      - "fastapi"
      - "requests"
      - "httpx"
      - "redis"
      - "celery"

  application:
    description: "Application services, command/query handlers, DTOs. Orchestrates domain objects. Defines repository interfaces (ports)."
    paths:
      - "src/application/**"
      - "src/use_cases/**"
      - "src/services/**"
      - "src/handlers/**"
      - "application/**"
      - "use_cases/**"
    allowedImportsFrom:
      - "src/domain/**"
      - "domain/**"
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - "infrastructure/**"
    forbiddenExternals:
      - "sqlalchemy"
      - "django.db"
      - "redis"
      - "celery"

  infrastructure:
    description: "Repository implementations, external API clients, database access, messaging. Implements application port interfaces."
    paths:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - "src/repositories/**"
      - "src/persistence/**"
      - "infrastructure/**"
      - "adapters/**"
    allowedImportsFrom:
      - "src/domain/**"
      - "src/application/**"
      - "domain/**"
      - "application/**"
    forbiddenImportsFrom: []

  presentation:
    description: "FastAPI routes, Django views, CLI commands. Inbound adapters."
    paths:
      - "src/api/**"
      - "src/routes/**"
      - "src/views/**"
      - "src/controllers/**"
      - "api/**"
      - "routes/**"
      - "views/**"
    allowedImportsFrom:
      - "src/application/**"
      - "application/**"
    forbiddenImportsFrom:
      - "src/domain/**"
      - "src/infrastructure/**"
      - "domain/**"
      - "infrastructure/**"

customRules:
  - id: "no-raw-exception-to-client"
    description: "HTTP responses must never expose raw Python exceptions or tracebacks"
    severity: "BLOCKER"
    pattern: "raise\\s+Exception\\(|HTTPException\\(status_code=500.*detail=str\\("
    fileScope: "presentation"

  - id: "no-orm-in-domain"
    description: "Domain entities must not use ORM decorators or mixin ORM base classes"
    severity: "BLOCKER"
    pattern: "class\\s+\\w+\\(.*Model\\)|class\\s+\\w+\\(.*Base\\):.*Column|mapped_column"
    fileScope: "domain"

  - id: "fastapi-docs-disabled-production"
    description: "FastAPI docs_url and redoc_url must be disabled in production"
    severity: "HIGH"
    pattern: "docs_url=|redoc_url="
    files: ["config/production.py", "app/main.py"]

  - id: "sync-db-in-async"
    description: "Synchronous database drivers must not be used in async route handlers"
    severity: "HIGH"
    pattern: "import\\s+psycopg2|import\\s+sqlite3|import\\s+pymysql"

approvedExternalDependencies:
  domain: []
  application: ["pydantic", "python-dateutil"]
  infrastructure: ["sqlalchemy", "asyncpg", "aiosqlite", "httpx", "redis", "celery"]
  presentation: ["fastapi", "uvicorn", "pydantic"]
