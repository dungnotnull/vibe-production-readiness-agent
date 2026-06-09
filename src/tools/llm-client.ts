/**
 * LLM Client — Anthropic API wrapper
 * Single point for all LLM calls: retry, cost tracking, structured output
 */

import Anthropic from '@anthropic-ai/sdk';
import type {
  LlmCallConfig,
  LlmCallResult,
  LlmCallType,
  LlmUsageTracker,
  Finding,
} from '../types';

const DEFAULT_CALL_CONFIGS: Record<LlmCallType, LlmCallConfig> = {
  'architecture-deep-dive': { callType: 'architecture-deep-dive', model: 'claude-sonnet-4-20250514', temperature: 0.1, maxTokens: 4096 },
  'logic-review':           { callType: 'logic-review',           model: 'claude-sonnet-4-20250514', temperature: 0.2, maxTokens: 4096 },
  'security-review':        { callType: 'security-review',        model: 'claude-sonnet-4-20250514', temperature: 0.2, maxTokens: 4096 },
  'fix-generation':         { callType: 'fix-generation',         model: 'claude-sonnet-4-20250514', temperature: 0.3, maxTokens: 4096 },
  'pr-summary':             { callType: 'pr-summary',             model: 'claude-sonnet-4-20250514', temperature: 0.4, maxTokens: 2048 },
};

export class LlmClient {
  private client: Anthropic | null = null;
  private usageTracker: LlmUsageTracker;
  private apiKey: string | undefined;
  private defaultModel: string;
  private maxRetries: number;

  constructor(apiKey?: string, defaultModel?: string) {
    this.apiKey = apiKey || process.env.ANTHROPIC_API_KEY;
    this.defaultModel = defaultModel || process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514';
    this.maxRetries = 3;

    this.usageTracker = {
      totalCalls: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCostEstimate: 0,
      callsByType: {
        'architecture-deep-dive': 0,
        'logic-review': 0,
        'security-review': 0,
        'fix-generation': 0,
        'pr-summary': 0,
      },
    };
  }

  /**
   * Check if LLM is available (API key is set)
   */
  isAvailable(): boolean {
    return !!this.apiKey;
  }

  /**
   * Initialize the Anthropic client lazily
   */
  private ensureClient(): Anthropic {
    if (!this.client) {
      if (!this.apiKey) {
        throw new Error('ANTHROPIC_API_KEY is not set. LLM calls are not available.');
      }
      this.client = new Anthropic({ apiKey: this.apiKey });
    }
    return this.client;
  }

  /**
   * Main LLM call method with retry logic and cost tracking
   */
  async call(
    systemPrompt: string,
    userPrompt: string,
    callType: LlmCallType,
    overrides?: Partial<LlmCallConfig>,
  ): Promise<LlmCallResult> {
    const config: LlmCallConfig = {
      ...DEFAULT_CALL_CONFIGS[callType],
      ...overrides,
      callType,
    };

    const startTime = Date.now();
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const client = this.ensureClient();
        const response = await client.messages.create({
          model: config.model,
          max_tokens: config.maxTokens,
          temperature: config.temperature,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        });

        const inputTokens = response.usage.input_tokens;
        const outputTokens = response.usage.output_tokens;
        const costEstimate = this.estimateCost(config.model, inputTokens, outputTokens);

        // Update usage tracker
        this.usageTracker.totalCalls++;
        this.usageTracker.totalInputTokens += inputTokens;
        this.usageTracker.totalOutputTokens += outputTokens;
        this.usageTracker.totalCostEstimate += costEstimate;
        this.usageTracker.callsByType[callType]++;

        // Extract text content from response
        const textContent = response.content
          .filter((block): block is Anthropic.TextBlock => block.type === 'text')
          .map((block) => block.text)
          .join('\n');

        // Parse findings from JSON response
        const findings = this.parseFindings(textContent, callType);

        return {
          callType,
          inputTokens,
          outputTokens,
          costEstimate,
          findings,
          durationMs: Date.now() - startTime,
        };
      } catch (error) {
        lastError = error as Error;

        // Don't retry on auth errors
        if (error instanceof Error && error.message.includes('authentication')) {
          throw error;
        }

        // Exponential backoff
        if (attempt < this.maxRetries) {
          const backoffMs = Math.pow(2, attempt) * 1000;
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
        }
      }
    }

    throw new Error(
      `LLM call failed after ${this.maxRetries} retries for ${callType}: ${lastError?.message}`,
    );
  }

  /**
   * Parse JSON findings from LLM response text
   */
  private parseFindings(responseText: string, callType: LlmCallType): Finding[] {
    try {
      // Try to extract JSON array from response
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        return [];
      }

      const parsed = JSON.parse(jsonMatch[0]);
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed.map((item: Record<string, unknown>, index: number) => ({
        id: `llm-${callType}-${index}`,
        ruleId: (item.ruleId as string) || `llm-${callType}`,
        severity: (item.severity as Finding['severity']) || 'MEDIUM',
        category: (item.category as Finding['category']) || 'ARCHITECTURE',
        file: (item.file as string) || '',
        line: item.line as number | undefined,
        column: item.column as number | undefined,
        finding: (item.finding as string) || '',
        fix: item.fix as string | undefined,
        reference: item.reference as string | undefined,
        source: 'LLM' as const,
        suppressed: false,
      }));
    } catch {
      // LLM response wasn't valid JSON — return empty findings
      return [];
    }
  }

  /**
   * Estimate cost for a single API call
   */
  private estimateCost(model: string, inputTokens: number, outputTokens: number): number {
    // Claude Sonnet pricing (approximate, as of 2025)
    if (model.includes('opus')) {
      return (inputTokens * 0.015 + outputTokens * 0.075) / 1000;
    }
    if (model.includes('haiku')) {
      return (inputTokens * 0.00025 + outputTokens * 0.00125) / 1000;
    }
    // Sonnet default
    return (inputTokens * 0.003 + outputTokens * 0.015) / 1000;
  }

  /**
   * Get current usage statistics
   */
  getUsage(): LlmUsageTracker {
    return { ...this.usageTracker };
  }

  /**
   * Reset usage tracker
   */
  resetUsage(): void {
    this.usageTracker = {
      totalCalls: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      totalCostEstimate: 0,
      callsByType: {
        'architecture-deep-dive': 0,
        'logic-review': 0,
        'security-review': 0,
        'fix-generation': 0,
        'pr-summary': 0,
      },
    };
  }
}
