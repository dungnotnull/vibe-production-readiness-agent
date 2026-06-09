# ============================================================
# Project Architecture Blueprint — Node.js Hexagonal (Ports & Adapters)
# Template: BLUEPRINT-nodejs-hexagonal.md
# Reviewed and approved by: [Team Lead Name]
# Last updated: [Date]
# ============================================================

name: "Node.js Hexagonal Architecture"
architectureStyle: "hexagonal"

layers:
  domain:
    description: "Core business logic and entities. Zero external dependencies. Contains domain services, value objects, domain events."
    paths:
      - "src/domain/**"
      - "src/core/**"
      - "src/entities/**"
    allowedImportsFrom: []
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - "src/controllers/**"
      - "src/routes/**"
    forbiddenExternals:
      - "typeorm"
      - "prisma"
      - "mongoose"
      - "sequelize"
      - "axios"
      - "express"
      - "fastify"
      - "nestjs"

  application:
    description: "Use cases, application services, and ports (interfaces). Orchestrates domain objects. Defines interfaces that infrastructure must implement."
    paths:
      - "src/application/**"
      - "src/use-cases/**"
      - "src/services/**"
      - "src/ports/**"
    allowedImportsFrom:
      - "src/domain/**"
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
    forbiddenExternals:
      - "typeorm"
      - "prisma"
      - "mongoose"
      - "pg"
      - "mysql2"
      - "ioredis"
      - "amqplib"

  infrastructure:
    description: "Database, external APIs, file system, messaging. Implements application port interfaces (adapters)."
    paths:
      - "src/infrastructure/**"
      - "src/adapters/**"
      - "src/database/**"
      - "src/repositories/**"
      - "src/persistence/**"
    allowedImportsFrom:
      - "src/domain/**"
      - "src/application/**"
    forbiddenImportsFrom: []

  presentation:
    description: "HTTP controllers, GraphQL resolvers, CLI handlers. Inbound adapters that drive the application."
    paths:
      - "src/controllers/**"
      - "src/resolvers/**"
      - "src/routes/**"
      - "src/http/**"
      - "src/api/**"
    allowedImportsFrom:
      - "src/application/**"
    forbiddenImportsFrom:
      - "src/domain/**"
      - "src/infrastructure/**"

customRules:
  - id: "no-raw-error-to-client"
    description: "HTTP responses must never contain raw Error objects or stack traces"
    severity: "BLOCKER"
    pattern: "res\\.json\\(\\s*err\\s*\\)|res\\.send\\(\\s*error\\.stack\\s*\\)|res\\.json\\(\\s*error\\s*\\)"
    fileScope: "presentation"

  - id: "no-orm-in-domain"
    description: "Domain entities must not use ORM decorators (@Entity, @Column, @Document)"
    severity: "BLOCKER"
    pattern: "@(Entity|Column|Table|Document|Schema)\\("
    fileScope: "domain"

  - id: "no-debug-log-in-prod-config"
    description: "Production config files must not enable debug logging"
    severity: "HIGH"
    files: ["config/production.*", ".env.production"]
    pattern: "LOG_LEVEL=debug|log_level.*debug"

  - id: "favicon-noise-filter"
    description: "Middleware must filter favicon.ico and static noise before logger"
    severity: "MEDIUM"
    checkType: "middleware_order"

approvedExternalDependencies:
  domain: []
  application: ["zod", "date-fns", "lodash", "uuid"]
  infrastructure: ["typeorm", "prisma", "mongoose", "axios", "ioredis", "bull", "amqplib", "pg", "mysql2"]
  presentation: ["express", "fastify", "zod", " helmet", "cors", "morgan"]
