/**
 * Report Generator — Generate Markdown reports and GitHub PR comments
 */

import type {
  Finding,
  ReviewReport,
  ReportStatus,
  ReportSummary,
  FindingSeverity,
  FindingCategory,
  LayerName,
  PrMetadata,
} from '../../types';

const SEVERITY_ORDER: Record<FindingSeverity, number> = {
  BLOCKER: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

const SEVERITY_ICONS: Record<FindingSeverity, string> = {
  BLOCKER: '🔴',
  HIGH: '🟠',
  MEDIUM: '🟡',
  LOW: '🔵',
};

export class ReportGenerator {
  /**
   * Generate a full review report from findings
   */
  generateReport(
    findings: Finding[],
    prMetadata?: PrMetadata,
    blueprintName?: string,
    knowledgeEntries?: string[],
  ): ReviewReport {
    // Filter out suppressed findings
    const activeFindings = findings.filter((f) => !f.suppressed);

    // Sort by severity then by file
    const sorted = [...activeFindings].sort((a, b) => {
      const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.file.localeCompare(b.file);
    });

    const summary = this.buildSummary(sorted);
    const status = this.determineStatus(sorted);
    const layersAffected = [...new Set(sorted.map((f) => f.file.split('/')[1] || 'unknown'))];

    const report: ReviewReport = {
      status,
      prNumber: prMetadata?.prNumber,
      branch: prMetadata ? `${prMetadata.headBranch} → ${prMetadata.baseBranch}` : 'local',
      reviewedAt: new Date().toISOString(),
      filesAnalyzed: new Set(sorted.map((f) => f.file)).size,
      layersAffected: layersAffected as LayerName[],
      blueprintUsed: blueprintName || 'auto-detected',
      knowledgeEntriesReferenced: knowledgeEntries || [],
      findings: sorted,
      summary,
      markdown: '', // Will be generated below
    };

    report.markdown = this.generateMarkdown(report);
    return report;
  }

  /**
   * Build summary statistics from findings
   */
  private buildSummary(findings: Finding[]): ReportSummary {
    const bySeverity: Record<FindingSeverity, number> = { BLOCKER: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    const byCategory: Record<FindingCategory, number> = { ARCHITECTURE: 0, LOGIC: 0, SECURITY: 0, OPERATIONAL: 0 };

    for (const f of findings) {
      bySeverity[f.severity]++;
      byCategory[f.category]++;
    }

    return {
      totalFindings: findings.length,
      bySeverity,
      byCategory,
      blockerCount: bySeverity.BLOCKER,
      highCount: bySeverity.HIGH,
      mediumCount: bySeverity.MEDIUM,
      lowCount: bySeverity.LOW,
    };
  }

  /**
   * Determine overall report status
   */
  private determineStatus(findings: Finding[]): ReportStatus {
    const hasBlocker = findings.some((f) => f.severity === 'BLOCKER');
    const hasHighOrMedium = findings.some((f) => f.severity === 'HIGH' || f.severity === 'MEDIUM');

    if (hasBlocker) return 'BLOCKED';
    if (hasHighOrMedium) return 'APPROVED_WITH_WARNINGS';
    return 'APPROVED';
  }

  /**
   * Generate Markdown report
   */
  private generateMarkdown(report: ReviewReport): string {
    const lines: string[] = [];

    lines.push('# 🔍 Production Readiness Review');
    if (report.prNumber) {
      lines.push(`**PR**: #${report.prNumber}`);
    }
    lines.push(`**Status**: ${this.getStatusBadge(report.status)}`);
    lines.push(`**Branch**: \`${report.branch}\``);
    lines.push(`**Reviewed**: ${report.reviewedAt}`);
    lines.push(`**Files analyzed**: ${report.filesAnalyzed}`);
    lines.push(`**Architecture Blueprint**: ${report.blueprintUsed}`);
    lines.push('');

    // Summary table
    lines.push('## Summary');
    lines.push('');
    lines.push('| Severity | Count | Categories |');
    lines.push('|----------|-------|------------|');
    for (const sev of ['BLOCKER', 'HIGH', 'MEDIUM', 'LOW'] as FindingSeverity[]) {
      const count = report.summary.bySeverity[sev];
      if (count > 0) {
        lines.push(`| ${SEVERITY_ICONS[sev]} ${sev} | ${count} | ${this.getCategoriesForSeverity(report, sev)} |`);
      }
    }
    lines.push('');

    // Verdict
    if (report.status === 'BLOCKED') {
      lines.push('**Verdict**: This PR contains BLOCKER issues that must be resolved before merging.');
    } else if (report.status === 'APPROVED_WITH_WARNINGS') {
      lines.push('**Verdict**: This PR is approved with warnings. Review HIGH/MEDIUM findings.');
    } else {
      lines.push('**Verdict**: This PR passes all production readiness checks. ✅');
    }
    lines.push('');

    // Detailed findings by severity
    const currentSev: FindingSeverity[] = ['BLOCKER', 'HIGH', 'MEDIUM', 'LOW'];
    for (const sev of currentSev) {
      const sevFindings = report.findings.filter((f) => f.severity === sev);
      if (sevFindings.length === 0) continue;

      lines.push(`## ${SEVERITY_ICONS[sev]} ${sev} Issues`);
      lines.push('');

      for (const finding of sevFindings) {
        lines.push(`### [${finding.id}] ${finding.ruleId}`);
        lines.push(`**File**: \`${finding.file}${finding.line ? `:${finding.line}` : ''}\``);
        lines.push(`**Category**: ${finding.category}`);
        lines.push(`**Finding**: ${finding.finding}`);
        lines.push('');

        if (finding.fix) {
          lines.push('**Fix**:');
          lines.push('```typescript');
          lines.push(finding.fix);
          lines.push('```');
          lines.push('');
        }

        if (finding.reference) {
          lines.push(`**Reference**: ${finding.reference}`);
          lines.push('');
        }
      }
    }

    // Referenced knowledge entries
    if (report.knowledgeEntriesReferenced.length > 0) {
      lines.push('## Referenced Knowledge Base Entries');
      lines.push('');
      for (const entry of report.knowledgeEntriesReferenced) {
        lines.push(`- ${entry}`);
      }
      lines.push('');
    }

    // LLM usage (if available)
    lines.push('---');
    lines.push(`*Generated by vibe-production-readiness-agent at ${report.reviewedAt}*`);

    return lines.join('\n');
  }

  private getStatusBadge(status: ReportStatus): string {
    switch (status) {
      case 'APPROVED':
        return '✅ APPROVED';
      case 'APPROVED_WITH_WARNINGS':
        return '⚠️ APPROVED WITH WARNINGS';
      case 'BLOCKED':
        return '🚫 BLOCKED';
    }
  }

  private getCategoriesForSeverity(report: ReviewReport, severity: FindingSeverity): string {
    const cats = report.findings
      .filter((f) => f.severity === severity)
      .map((f) => f.category);
    return [...new Set(cats)].join(', ');
  }

  /**
   * Format findings as JSON for programmatic use
   */
  generateJson(report: ReviewReport): string {
    return JSON.stringify(
      {
        status: report.status,
        findings: report.findings.map((f) => ({
          id: f.id,
          ruleId: f.ruleId,
          severity: f.severity,
          category: f.category,
          file: f.file,
          line: f.line,
          finding: f.finding,
          fix: f.fix,
          reference: f.reference,
        })),
        summary: report.summary,
      },
      null,
      2,
    );
  }

  /**
   * Format findings for GitHub PR inline comments
   */
  generateGitHubComments(report: ReviewReport): Array<{ path: string; line: number; body: string }> {
    return report.findings
      .filter((f) => f.line && f.severity !== 'LOW')
      .map((f) => ({
        path: f.file,
        line: f.line!,
        body: this.formatGitHubComment(f),
      }));
  }

  /**
   * Format a single finding as a GitHub PR review comment
   */
  private formatGitHubComment(finding: Finding): string {
    const lines: string[] = [];
    lines.push(`**${SEVERITY_ICONS[finding.severity]} ${finding.severity} — ${finding.ruleId}**`);
    lines.push('');
    lines.push(finding.finding);
    lines.push('');

    if (finding.fix) {
      lines.push('```suggestion');
      lines.push(finding.fix);
      lines.push('```');
      lines.push('');
    }

    if (finding.reference) {
      lines.push(`**Why**: ${finding.reference}`);
    }

    return lines.join('\n');
  }
}
