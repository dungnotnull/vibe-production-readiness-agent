/**
 * Layer Violation Detector — Check imports against Blueprint layer rules
 */

import type {
  ParsedBlueprint,
  ImportGraph,
  Finding,
  LayerName,
  ImportEdge,
} from '../../types';
import { BlueprintParser } from '../blueprint-parser';

export class LayerViolationDetector {
  private blueprintParser: BlueprintParser;

  constructor() {
    this.blueprintParser = new BlueprintParser();
  }

  /**
   * Detect layer violations in the import graph against the Blueprint
   */
  detect(
    importGraph: ImportGraph,
    blueprint: ParsedBlueprint,
    fileLayerMap: Map<string, LayerName | null>,
  ): Finding[] {
    const findings: Finding[] = [];

    for (const [filePath, edges] of importGraph.edges) {
      const fromLayer = fileLayerMap.get(filePath);
      if (!fromLayer) continue; // File not in any known layer

      for (const edge of edges) {
        // Check internal layer violations
        if (!edge.isExternal && edge.resolvedPath) {
          const toLayer = fileLayerMap.get(edge.resolvedPath);
          if (toLayer && fromLayer !== toLayer) {
            const isAllowed = this.blueprintParser.isImportAllowed(fromLayer, toLayer, blueprint);
            if (!isAllowed) {
              findings.push(
                this.createViolationFinding(filePath, fromLayer, toLayer, edge),
              );
            }
          }
        }

        // Check forbidden external dependencies
        if (edge.isExternal) {
          const packageName = this.extractPackageName(edge.importPath);
          const forbiddenExternals = this.blueprintParser.getForbiddenExternals(
            fromLayer,
            blueprint,
          );
          if (
            forbiddenExternals.length > 0 &&
            forbiddenExternals.includes(packageName)
          ) {
            findings.push(
              this.createForbiddenExternalFinding(filePath, fromLayer, packageName, edge),
            );
          }
        }
      }
    }

    // Check for # vibe-ignore suppressions
    return findings.map((f) => this.checkSuppression(f, fileLayerMap));
  }

  /**
   * Create a finding for a layer violation
   */
  private createViolationFinding(
    filePath: string,
    fromLayer: LayerName,
    toLayer: LayerName,
    edge: ImportEdge,
  ): Finding {
    const isBlocker = fromLayer.toLowerCase().includes('domain') || fromLayer.toLowerCase().includes('entities');

    return {
      id: `arch-violation-${filePath}-${toLayer}`,
      ruleId: 'layer-boundary-violation',
      severity: isBlocker ? 'BLOCKER' : 'HIGH',
      category: 'ARCHITECTURE',
      file: filePath,
      finding: `Architecture violation: ${fromLayer} layer imports from ${toLayer} layer. ` +
        `The Dependency Rule states that source code dependencies must point inward only. ` +
        `Imported: ${edge.importPath} (${edge.importedSymbols.join(', ')})`,
      fix: this.generateFix(fromLayer, toLayer, edge),
      reference: '[KB-2025-06-01-001]',
      source: 'AST',
      suppressed: false,
    };
  }

  /**
   * Create a finding for a forbidden external dependency
   */
  private createForbiddenExternalFinding(
    filePath: string,
    fromLayer: LayerName,
    packageName: string,
    edge: ImportEdge,
  ): Finding {
    return {
      id: `arch-external-${filePath}-${packageName}`,
      ruleId: 'forbidden-external-dependency',
      severity: 'BLOCKER',
      category: 'ARCHITECTURE',
      file: filePath,
      finding: `Forbidden external dependency in ${fromLayer} layer: "${packageName}" is not allowed. ` +
        `The ${fromLayer} layer must have zero external dependencies to remain testable and portable.`,
      fix: `Remove the "${packageName}" import from the ${fromLayer} layer. ` +
        `Move this dependency to Infrastructure layer and use dependency injection.`,
      reference: '[KB-2025-06-01-002]',
      source: 'AST',
      suppressed: false,
    };
  }

  /**
   * Generate a fix suggestion for a layer violation
   */
  private generateFix(
    fromLayer: LayerName,
    toLayer: LayerName,
    edge: ImportEdge,
  ): string {
    if (fromLayer.toLowerCase().includes('domain') || fromLayer.toLowerCase().includes('entities')) {
      return `Domain layer must not import from ${toLayer}. ` +
        `Define an interface (port) in the Domain layer and inject the ${toLayer} implementation via constructor.\n` +
        `// ❌ Current\n` +
        `import { ${edge.importedSymbols.join(', ')} } from '${edge.importPath}';\n` +
        `// ✅ Fix: Define interface in Domain, implement in Infrastructure\n` +
        `// Domain: export interface I${edge.importedSymbols[0]} { ... }\n` +
        `// Infrastructure: import { ${edge.importedSymbols.join(', ')} } from '${edge.importPath}'; // implements I${edge.importedSymbols[0]}`;
    }

    if (fromLayer.toLowerCase().includes('application') || fromLayer.toLowerCase().includes('usecase')) {
      return `Application layer must not import from ${toLayer} directly. ` +
        `Use dependency injection: define the interface in Application, implement in Infrastructure.\n` +
        `// ❌ Current\n` +
        `import { ${edge.importedSymbols.join(', ')} } from '${edge.importPath}';\n` +
        `// ✅ Fix: Inject the dependency via constructor\n` +
        `constructor(private readonly ${edge.importedSymbols[0].charAt(0).toLowerCase() + edge.importedSymbols[0].slice(1)}: I${edge.importedSymbols[0]}) {}`;
    }

    if (fromLayer.toLowerCase().includes('presentation') || fromLayer.toLowerCase().includes('controller')) {
      return `Presentation layer must not import from ${toLayer} directly. ` +
        `Use the Application layer (use case) as the entry point.\n` +
        `// ❌ Current\n` +
        `import { ${edge.importedSymbols.join(', ')} } from '${edge.importPath}';\n` +
        `// ✅ Fix: Import from Application layer\n` +
        `import { ${edge.importedSymbols.join(', ')} } from '../application/...';`;
    }

    return `Layer violation: ${fromLayer} → ${toLayer}. Refactor to respect the Dependency Rule.`;
  }

  /**
   * Extract the package name from an import path (first segment for npm packages)
   */
  private extractPackageName(importPath: string): string {
    // Handle scoped packages: @scope/package
    if (importPath.startsWith('@')) {
      const parts = importPath.split('/');
      return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : importPath;
    }
    // Regular packages: package/submodule → package
    return importPath.split('/')[0];
  }

  /**
   * Check if a finding is suppressed by a # vibe-ignore comment
   */
  private checkSuppression(finding: Finding, fileLayerMap: Map<string, LayerName | null>): Finding {
    // In real implementation, we would read the file and check for
    // # vibe-ignore: rule-id or // vibe-ignore: rule-id comments
    // For now, just return as-is (suppression is handled in the orchestrator)
    return finding;
  }
}
