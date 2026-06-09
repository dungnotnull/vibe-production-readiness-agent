/**
 * GitHub API Client — wraps @octokit/rest for PR operations
 */

import { Octokit } from '@octokit/rest';
import type { PrDiff, ChangedFile, PrMetadata } from '../types';

export class GitHubClient {
  private octokit: Octokit | null = null;
  private token: string | undefined;
  private defaultOwner: string | undefined;
  private defaultRepo: string | undefined;

  constructor(token?: string, repo?: string) {
    this.token = token || process.env.GITHUB_TOKEN;
    if (repo) {
      const parts = repo.split('/');
      this.defaultOwner = parts[0];
      this.defaultRepo = parts[1];
    } else if (process.env.GITHUB_REPO) {
      const parts = process.env.GITHUB_REPO.split('/');
      this.defaultOwner = parts[0];
      this.defaultRepo = parts[1];
    }
  }

  isAvailable(): boolean {
    return !!this.token;
  }

  private ensureClient(): Octokit {
    if (!this.octokit) {
      if (!this.token) {
        throw new Error('GITHUB_TOKEN is not set. GitHub operations are not available.');
      }
      this.octokit = new Octokit({ auth: this.token });
    }
    return this.octokit;
  }

  /**
   * Fetch PR files and diff from GitHub
   */
  async fetchPrDiff(owner: string, repo: string, prNumber: number): Promise<PrDiff> {
    const octokit = this.ensureClient();

    const { data: pr } = await octokit.pulls.get({ owner, repo, pull_number: prNumber });

    const { data: files } = await octokit.pulls.listFiles({ owner, repo, pull_number: prNumber });

    const changedFiles: ChangedFile[] = files.map((f) => ({
      path: f.filename,
      status: f.status as ChangedFile['status'],
      additions: f.additions,
      deletions: f.deletions,
      patch: f.patch || '',
    }));

    return {
      prNumber,
      baseBranch: pr.base.ref,
      headBranch: pr.head.ref,
      changedFiles,
      stats: {
        additions: pr.additions,
        deletions: pr.deletions,
        files: files.length,
      },
    };
  }

  /**
   * Fetch full file content for a given path at a specific ref
   */
  async fetchFileContent(
    owner: string,
    repo: string,
    path: string,
    ref: string,
  ): Promise<string | null> {
    const octokit = this.ensureClient();
    try {
      const { data } = await octokit.repos.getContent({ owner, repo, path, ref });
      if ('content' in data && data.content) {
        return Buffer.from(data.content, 'base64').toString('utf-8');
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Fetch PR metadata
   */
  async fetchPrMetadata(owner: string, repo: string, prNumber: number): Promise<PrMetadata> {
    const octokit = this.ensureClient();
    const { data: pr } = await octokit.pulls.get({ owner, repo, pull_number: prNumber });

    return {
      prNumber,
      title: pr.title,
      description: pr.body || '',
      baseBranch: pr.base.ref,
      headBranch: pr.head.ref,
      author: pr.user?.login || 'unknown',
      url: pr.html_url,
    };
  }

  /**
   * Post a PR review comment
   */
  async postPrReview(
    owner: string,
    repo: string,
    prNumber: number,
    body: string,
    event: 'APPROVE' | 'REQUEST_CHANGES' | 'COMMENT',
    comments: Array<{ path: string; line: number; body: string }>,
  ): Promise<void> {
    const octokit = this.ensureClient();

    // Get the latest commit SHA on the PR
    const { data: pr } = await octokit.pulls.get({ owner, repo, pull_number: prNumber });

    await octokit.pulls.createReview({
      owner,
      repo,
      pull_number: prNumber,
      commit_id: pr.head.sha,
      body,
      event,
      comments: comments.map((c) => ({
        path: c.path,
        position: c.line,
        body: c.body,
      })),
    });
  }

  /**
   * Add labels to a PR
   */
  async addLabels(
    owner: string,
    repo: string,
    prNumber: number,
    labels: string[],
  ): Promise<void> {
    const octokit = this.ensureClient();
    await octokit.issues.addLabels({ owner, repo, issue_number: prNumber, labels });
  }

  /**
   * Get default owner/repo from config
   */
  getDefaultRepo(): { owner: string; repo: string } | null {
    if (this.defaultOwner && this.defaultRepo) {
      return { owner: this.defaultOwner, repo: this.defaultRepo };
    }
    return null;
  }
}
