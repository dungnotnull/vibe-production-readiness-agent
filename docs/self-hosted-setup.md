# Self-Hosted Setup Guide

This guide covers running vibe-production-readiness-agent as a self-hosted webhook server for automatic PR reviews.

## Prerequisites

- Node.js 22+
- Python 3.11+
- Docker (optional, for containerized deployment)

## Option 1: Direct Node.js

```bash
git clone https://github.com/your-org/vibe-production-readiness-agent.git
cd vibe-production-readiness-agent
npm install
cp .env.example .env
# Edit .env with your ANTHROPIC_API_KEY and GITHUB_TOKEN
npm run build
npm run agent -- webhook --port 3000
```

## Option 2: Docker

```bash
docker build -t vibe-prod-agent .
docker-compose up -d
```

## GitHub App Setup

1. GitHub Settings -> Developer settings -> GitHub Apps -> New GitHub App
2. Webhook URL: https://your-domain.com/webhook
3. Webhook secret matches GITHUB_WEBHOOK_SECRET
4. Subscribe to: Pull request events
5. Permissions: Pull requests Read/Write, Contents Read, Issues Write

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| ANTHROPIC_API_KEY | Yes | Anthropic API key |
| GITHUB_TOKEN | Yes | GitHub token |
| GITHUB_REPO | No | Default repository |
| GITHUB_WEBHOOK_SECRET | No | Webhook signature key |
| ANTHROPIC_MODEL | No | LLM model (default: claude-sonnet-4-20250514) |
| WEBHOOK_PORT | No | Server port (default: 3000) |
| LOG_LEVEL | No | debug/info/warn/error |
| KNOWLEDGE_BRAIN_PATH | No | Path to KB (default: ./SECOND-KNOWLEDGE-BRAIN.md) |
