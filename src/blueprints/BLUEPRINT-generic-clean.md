# ============================================================
# Project Architecture Blueprint — Generic Clean Architecture
# Template: BLUEPRINT-generic-clean.md
# Language-agnostic Uncle Bob Clean Architecture
# Reviewed and approved by: [Team Lead Name]
# Last updated: [Date]
# ============================================================

name: "Generic Clean Architecture"
architectureStyle: "clean"

layers:
  entities:
    description: "Enterprise business rules and domain entities. Innermost ring. Zero external dependencies. Pure business logic."
    paths:
      - "src/entities/**"
      - "src/domain/**"
      - "src/core/**"
      - "entities/**"
      - "domain/**"
      - "core/**"
    allowedImportsFrom: []
    forbiddenImportsFrom:
      - "src/use-cases/**"
      - "src/application/**"
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/controllers/**"
      - "src/routes/**"
      - "src/api/**"
      - "use-cases/**"
      - "application/**"
      - "infrastructure/**"
      - "controllers/**"

  useCases:
    description: "Application business rules (use cases / interactors). Orchestrates entities. Defines interfaces for infrastructure."
    paths:
      - "src/use-cases/**"
      - "src/application/**"
      - "src/interactors/**"
      - "src/services/**"
      - "use-cases/**"
      - "application/**"
    allowedImportsFrom:
      - "src/entities/**"
      - "src/domain/**"
      - "src/core/**"
      - "entities/**"
      - "domain/**"
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/controllers/**"
      - "infrastructure/**"

  interfaceAdapters:
    description: "Interface adapters — controllers, presenters, gateways (repository interfaces), view models. Translates data between use cases and external layers."
    paths:
      - "src/controllers/**"
      - "src/presenters/**"
      - "src/gateways/**"
      - "src/interfaces/**"
      - "controllers/**"
      - "presenters/**"
    allowedImportsFrom:
      - "src/use-cases/**"
      - "src/application/**"
      - "src/entities/**"
      - "use-cases/**"
      - "application/**"
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "infrastructure/**"

  frameworks:
    description: "Frameworks & drivers — web, database, UI, external services. Outermost ring. Implements interfaces defined in inner rings."
    paths:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - "src/web/**"
      - "infrastructure/**"
      - "adapters/**"
    allowedImportsFrom:
      - "src/entities/**"
      - "src/use-cases/**"
      - "src/application/**"
      - "src/interface-adapters/**"
      - "entities/**"
      - "use-cases/**"
    forbiddenImportsFrom: []

customRules:
  - id: "no-raw-error-to-client"
    description: "HTTP responses must never contain raw Error objects or stack traces"
    severity: "BLOCKER"
    pattern: "res\\.json\\(\\s*err\\s*\\)|res\\.send\\(\\s*error\\.stack\\s*\\)|res\\.json\\(\\s*error\\s*\\)"

  - id: "no-framework-in-entities"
    description: "Entity layer must not import any framework-specific packages"
    severity: "BLOCKER"
    fileScope: "entities"

  - id: "no-db-in-use-cases"
    description: "Use case layer must not import database drivers directly"
    severity: "BLOCKER"
    fileScope: "useCases"

approvedExternalDependencies:
  entities: []
  useCases: ["zod", "date-fns", "lodash"]
  interfaceAdapters: ["zod", "express", "fastify"]
  frameworks: ["typeorm", "prisma", "mongoose", "express", "fastify", "axios", "redis"]
