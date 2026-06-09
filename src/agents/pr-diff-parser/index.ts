import { logger } from '../../tools/logger';
/**
 * PR Diff Parser — Parse GitHub PR diffs and local diff files
 */

import * as fs from 'fs';
import parseDiff from 'parse-diff';
import { GitHubClient } from '../../tools/github-client';
import type { PrDiff, ChangedFile, PrMetadata } from '../../types';

export class PrDiffParser {
  private githubClient: GitHubClient | null = null;

  constructor(githubClient?: GitHubClient) {
    this.githubClient = githubClient || null;
  }

  /**
   * Fetch and parse a GitHub PR diff
   */
  async fetchFromGitHub(owner: string, repo: string, prNumber: number): Promise<{
    diff: PrDiff;
    metadata: PrMetadata;
  }> {
    if (!this.githubClient || !this.githubClient.isAvailable()) {
      throw new Error('GitHub client is not available. Set GITHUB_TOKEN environment variable.');
    }

    const [prDiff, metadata] = await Promise.all([
      this.githubClient.fetchPrDiff(owner, repo, prNumber),
      this.githubClient.fetchPrMetadata(owner, repo, prNumber),
    ]);

    return { diff: prDiff, metadata };
  }

  /**
   * Parse a local unified diff file
   */
  parseDiffFile(diffPath: string): PrDiff {
    const content = fs.readFileSync(diffPath, 'utf-8');
    return this.parseDiffContent(content);
  }

  /**
   * Parse diff content from string
   */
  parseDiffContent(content: string): PrDiff {
    const parsed: any[] = (parseDiff as any)(content);

    const changedFiles: ChangedFile[] = parsed.map((file) => ({
      path: file.to || file.from || '',
      status: file.new ? 'added' : file.deleted ? 'deleted' : file.rename ? 'renamed' : 'modified',
      additions: file.additions,
      deletions: file.deletions,
      patch: file.chunks
        .map((chunk) => chunk.content + '\n' + chunk.changes.map((c) => c.content).join('\n'))
        .join('\n'),
    }));

    const totalAdditions = changedFiles.reduce((sum, f) => sum + f.additions, 0);
    const totalDeletions = changedFiles.reduce((sum, f) => sum + f.deletions, 0);

    return {
      baseBranch: 'local',
      headBranch: 'local',
      changedFiles,
      stats: {
        additions: totalAdditions,
        deletions: totalDeletions,
        files: changedFiles.length,
      },
    };
  }

  /**
   * Scan a directory and return all source files as ChangedFiles (for --dir mode)
   */
  scanDirectory(dirPath: string, extensions: string[] = ['.ts', '.tsx', '.js', '.jsx', '.py']): PrDiff {
    const changedFiles: ChangedFile[] = [];

    const scanDir = (dir: string) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = `${dir}/${entry.name}`;
        if (entry.isDirectory()) {
          // Skip common non-source directories
          if (['node_modules', '.git', 'dist', 'build', '__pycache__', '.next'].includes(entry.name)) {
            continue;
          }
          scanDir(fullPath);
        } else if (entry.isFile()) {
          const ext = '.' + entry.name.split('.').pop();
          if (extensions.includes(ext)) {
            const content = fs.readFileSync(fullPath, 'utf-8');
            changedFiles.push({
              path: fullPath.replace(/\\/g, '/'),
              status: 'added',
              additions: content.split('\n').length,
              deletions: 0,
              patch: content,
              fullContent: content,
            });
          }
        }
      }
    };

    scanDir(dirPath);

    return {
      baseBranch: 'local',
      headBranch: 'local',
      changedFiles,
      stats: {
        additions: changedFiles.reduce((sum, f) => sum + f.additions, 0),
        deletions: 0,
        files: changedFiles.length,
      },
    };
  }

  /**
   * Enrich changed files with full content (fetch from GitHub or read from disk)
   */
  async enrichWithFullContent(
    diff: PrDiff,
    owner?: string,
    repo?: string,
    ref?: string,
  ): Promise<PrDiff> {
    // If GitHub client is available, fetch full content from API
    if (this.githubClient && owner && repo && ref) {
      for (const file of diff.changedFiles) {
        if (!file.fullContent) {
          file.fullContent = (await this.githubClient.fetchFileContent(owner, repo, file.path, ref)) || undefined;
        }
      }
    } else {
      // Try to read from local filesystem
      for (const file of diff.changedFiles) {
        if (!file.fullContent && fs.existsSync(file.path)) {
          file.fullContent = fs.readFileSync(file.path, 'utf-8');
        }
      }
    }

    return diff;
  }
}
