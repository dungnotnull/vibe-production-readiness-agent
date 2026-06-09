FROM node:22-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y python3 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN npm ci --ignore-scripts

COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

FROM node:22-slim

WORKDIR /app

RUN apt-get update && apt-get install -y python3 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --ignore-scripts

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/blueprints ./src/blueprints
COPY --from=builder /app/src/prompts ./src/prompts
COPY src/tools/python-ast-parser.py ./src/tools/python-ast-parser.py
COPY SECOND-KNOWLEDGE-BRAIN.md ./SECOND-KNOWLEDGE-BRAIN.md

ENV NODE_ENV=production
ENV LOG_LEVEL=info

EXPOSE 3000

CMD ["node", "dist/cli/index.js"]
