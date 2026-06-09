import { logger } from '../../tools/logger';
/**
 * Knowledge Updater — Crawl authoritative sources and update SECOND-KNOWLEDGE-BRAIN.md
 * Sources: OWASP, Martin Fowler, Node.js security, arXiv, framework changelogs
 */

import * as fs from 'fs';
import * as path from 'path';
import { LlmClient } from '../../tools/llm-client';
import type { KnowledgeEntry } from '../../types';

interface CrawlSource {
  name: string;
  url: string;
  category: string;
}

const DEFAULT_SOURCES: CrawlSource[] = [
  { name: 'OWASP Blog', url: 'https://owasp.org/blog/', category: 'security' },
  { name: 'Martin Fowler Bliki', url: 'https://martinfowler.com/bliki/', category: 'architecture' },
  { name: 'Node.js Security', url: 'https://nodejs.org/en/blog/vulnerability', category: 'security' },
  { name: 'Clean Coder Blog', url: 'https://blog.cleancoder.com/', category: 'architecture' },
  { name: 'NestJS Releases', url: 'https://github.com/nestjs/nest/releases', category: 'framework' },
  { name: 'FastAPI Changelog', url: 'https://fastapi.tiangolo.com/release-notes/', category: 'framework' },
];

export class KnowledgeUpdater {
  private llmClient: LlmClient;
  private brainPath: string;

  constructor(llmClient: LlmClient, brainPath?: string) {
    this.llmClient = llmClient;
    this.brainPath = brainPath || process.env.KNOWLEDGE_BRAIN_PATH || './SECOND-KNOWLEDGE-BRAIN.md';
  }

  /**
   * Run the knowledge update crawl
   */
  async update(sources?: string[]): Promise<{ entriesAdded: number; errors: string[] }> {
    const errors: string[] = [];
    let entriesAdded = 0;

    const activeSources = sources && sources.length > 0
      ? DEFAULT_SOURCES.filter((s) => sources.includes(s.name.toLowerCase().replace(/\s/g, '-')))
      : DEFAULT_SOURCES;

    for (const source of activeSources) {
      try {
        const items = await this.crawlSource(source);
        for (const item of items) {
          try {
            const entry = await this.summarizeAndCreateEntry(item, source.category);
            if (entry) {
              this.appendEntryToBrain(entry);
              entriesAdded++;
            }
          } catch (err) {
            errors.push(`Failed to process item from ${source.name}: ${(err as Error).message}`);
          }
        }
      } catch (err) {
        errors.push(`Failed to crawl ${source.name}: ${(err as Error).message}`);
      }
    }

    return { entriesAdded, errors };
  }

  /**
   * Crawl a source for new content (placeholder — real HTTP crawling in Phase 4)
   */
  private async crawlSource(source: CrawlSource): Promise<Array<{ title: string; url: string; content: string }>> {
    // In Phase 4, this will use trafilatura + RSS to actually crawl URLs
    // For now, return empty — the infrastructure is in place for future implementation
    logger.info(`[KnowledgeUpdater] Crawling ${source.name} at ${source.url}...`);
    return [];
  }

  /**
   * Use LLM to summarize crawled content and create a knowledge entry
   */
  private async summarizeAndCreateEntry(
    item: { title: string; url: string; content: string },
    category: string,
  ): Promise<KnowledgeEntry | null> {
    if (!this.llmClient.isAvailable()) {
      logger.warn('[KnowledgeUpdater] LLM not available — skipping summarization');
      return null;
    }

    const systemPrompt = `You are a knowledge curator for a production readiness agent. Summarize the following content into a structured knowledge base entry. Focus on actionable findings that help detect code issues.`;

    const userPrompt = `Title: ${item.title}
URL: ${item.url}
Category: ${category}
Content: ${item.content.slice(0, 3000)}

Produce a JSON object with:
- summary (200 words max)
- keyFindings (array of 3-5 practical findings)
- relevanceScore (0-1)
- categories (array of relevant agent component names)`;

    const result = await this.llmClient.call(systemPrompt, userPrompt, 'pr-summary');

    const date = new Date().toISOString().split('T')[0];
    const id = `KB-${date}-${String(Date.now()).slice(-6)}`;

    return {
      id,
      date,
      title: item.title,
      summary: item.content.slice(0, 200),
      categories: [category],
      relevanceScore: 0.5,
      url: item.url,
    };
  }

  /**
   * Append a knowledge entry to SECOND-KNOWLEDGE-BRAIN.md
   */
  private appendEntryToBrain(entry: KnowledgeEntry): void {
    const brainDir = path.dirname(this.brainPath);
    if (!fs.existsSync(brainDir)) {
      fs.mkdirSync(brainDir, { recursive: true });
    }

    const entryMarkdown = `

---

## [${entry.date}] [${entry.id}] ${entry.title}

**Source**: ${entry.url || 'Crawled content'}
**Relevance Score**: ${entry.relevanceScore}
**Categories**: ${entry.categories.join(', ')}

### Summary
${entry.summary}

### Citation
\`${entry.id}\`
`;

    fs.appendFileSync(this.brainPath, entryMarkdown, 'utf-8');
    logger.info(`[KnowledgeUpdater] Added entry: ${entry.id}`);
  }

  /**
   * Search knowledge base for relevant entries (simple keyword matching for now)
   * ChromaDB semantic search will be added in Phase 4
   */
  searchRelevant(query: string, topK: number = 3): KnowledgeEntry[] {
    if (!fs.existsSync(this.brainPath)) {
      return [];
    }

    const content = fs.readFileSync(this.brainPath, 'utf-8');
    const keywords = query.toLowerCase().split(/\s+/).filter((w) => w.length > 3);

    // Simple keyword matching — extract entries that contain the most keywords
    const entries: KnowledgeEntry[] = [];
    const entryBlocks = content.split(/^---$/m).filter((b) => b.trim());

    for (const block of entryBlocks) {
      const idMatch = block.match(/\[KB-[\d-]+\]/);
      const titleMatch = block.match(/##\s+\[[\d-]+\]\s+\[([^\]]+)\]\s+(.+)/);

      if (idMatch && titleMatch) {
        const blockLower = block.toLowerCase();
        const matchCount = keywords.filter((kw) => blockLower.includes(kw)).length;

        if (matchCount > 0) {
          entries.push({
            id: idMatch[0].replace(/[\[\]]/g, ''),
            date: titleMatch[1] || new Date().toISOString().split('T')[0],
            title: titleMatch[2]?.trim() || 'Unknown',
            summary: block.slice(0, 300),
            categories: [],
            relevanceScore: matchCount / keywords.length,
          });
        }
      }
    }

    return entries
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, topK);
  }
}
