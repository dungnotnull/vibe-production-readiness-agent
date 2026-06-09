# ============================================================
# Project Architecture Blueprint — Next.js App Router Fullstack
# Template: BLUEPRINT-nextjs-fullstack.md
# Reviewed and approved by: [Team Lead Name]
# Last updated: [Date]
# ============================================================

name: "Next.js App Router Fullstack"
architectureStyle: "custom"

layers:
  presentation:
    description: "React Server Components, Client Components, UI components, layouts, pages. No direct data mutation."
    paths:
      - "app/**/page.tsx"
      - "app/**/layout.tsx"
      - "app/**/loading.tsx"
      - "app/**/error.tsx"
      - "app/**/not-found.tsx"
      - "components/**"
      - "app/**/components/**"
    allowedImportsFrom:
      - "src/actions/**"
      - "src/lib/**"
      - "src/types/**"
    forbiddenImportsFrom:
      - "src/data/**"
      - "src/infrastructure/**"
      - "src/repositories/**"

  application:
    description: "Server Actions — thin application layer that validates input and calls data layer. Must be in 'use server' files."
    paths:
      - "src/actions/**"
      - "app/**/actions.ts"
      - "app/**/actions/**"
    allowedImportsFrom:
      - "src/data/**"
      - "src/lib/**"
      - "src/types/**"
    forbiddenImportsFrom:
      - "src/infrastructure/**"
      - "node_modules/**"
    forbiddenExternals:
      - "prisma"
      - "@prisma/client"
      - "mongoose"

  data:
    description: "Data access layer — database queries, API calls, data fetching. Encapsulates all persistence details."
    paths:
      - "src/data/**"
      - "src/repositories/**"
      - "src/infrastructure/**"
      - "lib/db/**"
      - "lib/data/**"
    allowedImportsFrom:
      - "src/lib/**"
      - "src/types/**"
    forbiddenImportsFrom: []

  shared:
    description: "Shared utilities, types, constants. May be imported by any layer."
    paths:
      - "src/lib/**"
      - "src/types/**"
      - "src/utils/**"
      - "lib/**"
      - "types/**"
    allowedImportsFrom: []
    forbiddenImportsFrom: []

customRules:
  - id: "no-client-side-data-mutation"
    description: "Client components must not directly call database or API mutation functions"
    severity: "BLOCKER"
    pattern: "\"use client\"[\\s\\S]*?(prisma|mongoose|fetch\\(.*method.*POST|DELETE|PUT)"
    fileScope: "presentation"

  - id: "no-server-only-leak"
    description: "Server-only code must not be imported in client components"
    severity: "BLOCKER"
    pattern: "import.*from.*['\"]server-only['\"]"
    fileScope: "presentation"

  - id: "no-env-var-in-client"
    description: "Only NEXT_PUBLIC_ env vars are available in client components"
    severity: "HIGH"
    pattern: "process\\.env\\.(?!NEXT_PUBLIC_)\\w+"
    fileScope: "presentation"

  - id: "server-action-form-validation"
    description: "Server Actions must validate input with zod or similar"
    severity: "HIGH"
    pattern: "'use server'"
    checkType: "server_action_validation"

approvedExternalDependencies:
  presentation: ["react", "next", "zod", "@radix-ui/react-*", "tailwindcss", "framer-motion"]
  application: ["zod", "next", "react"]
  data: ["prisma", "@prisma/client", "mongoose", "drizzle-orm", "redis", "stripe"]
  shared: ["zod", "date-fns", "clsx", "lodash"]
