/**
 * Import Graph Builder — Construct import dependency graph for changed files
 * Supports TypeScript (ts-morph), JavaScript (@babel/parser), and Python (sidecar)
 */

import * as path from 'path';
import { AstParser } from '../../tools/ast-parser';
import type { ImportEdge, ImportGraph, ChangedFile } from '../../types';

export class ImportGraphBuilder {
  private astParser: AstParser;

  constructor() {
    this.astParser = new AstParser();
  }

  /**
   * Build import graph for a list of changed files
   */
  buildGraph(changedFiles: ChangedFile[], projectRoot: string): ImportGraph {
    const edges = new Map<string, ImportEdge[]>();

    for (const file of changedFiles) {
      if (file.status === 'deleted') continue;
      if (!file.fullContent) continue;

      const fileImports = this.extractImportsForFile(file, projectRoot);
      edges.set(file.path, fileImports);
    }

    return {
      edges,
      analyzedFiles: changedFiles.filter((f) => f.status !== 'deleted').map((f) => f.path),
    };
  }

  /**
   * Extract imports from a single file
   */
  private extractImportsForFile(file: ChangedFile, projectRoot: string): ImportEdge[] {
    const ext = path.extname(file.path).toLowerCase();

    switch (ext) {
      case '.ts':
      case '.tsx':
      case '.js':
      case '.jsx':
      case '.mjs':
        return this.extractTypeScriptImports(file.path, file.fullContent!, projectRoot);
      case '.py':
        return this.extractPythonImports(file.path, file.fullContent!, projectRoot);
      default:
        // Unsupported file type — return empty
        return [];
    }
  }

  /**
   * Extract imports from TypeScript/JavaScript files using ts-morph
   */
  private extractTypeScriptImports(
    filePath: string,
    content: string,
    projectRoot: string,
  ): ImportEdge[] {
    const rawEdges = this.astParser.extractImports(filePath, content);

    // Resolve relative import paths to absolute project paths
    return rawEdges.map((edge) => ({
      ...edge,
      resolvedPath: edge.isExternal
        ? undefined
        : this.resolveRelativeImport(filePath, edge.importPath, projectRoot),
    }));
  }

  /**
   * Extract imports from Python files (regex-based, sidecar in Phase 1+)
   */
  private extractPythonImports(
    filePath: string,
    content: string,
    projectRoot: string,
  ): ImportEdge[] {
    const edges: ImportEdge[] = [];
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Match: from x.y import z
      const fromImportMatch = line.match(/^from\s+([\w.]+)\s+import\s+(.+)/);
      if (fromImportMatch) {
        const importPath = fromImportMatch[1];
        const symbols = fromImportMatch[2]
          .split(',')
          .map((s) => s.trim().split(/\s+as\s+/)[0].trim());

        edges.push({
          fromFile: filePath,
          importPath,
          importedSymbols: symbols,
          isExternal: !importPath.startsWith('.'),
          importType: 'named',
          resolvedPath: importPath.startsWith('.')
            ? this.resolveRelativeImport(filePath, importPath, projectRoot)
            : undefined,
        });
        continue;
      }

      // Match: import x.y
      const importMatch = line.match(/^import\s+([\w.]+)/);
      if (importMatch) {
        const importPath = importMatch[1];
        edges.push({
          fromFile: filePath,
          importPath,
          importedSymbols: [importPath.split('.').pop()!],
          isExternal: !importPath.startsWith('.'),
          importType: 'named',
          resolvedPath: importPath.startsWith('.')
            ? this.resolveRelativeImport(filePath, importPath, projectRoot)
            : undefined,
        });
      }
    }

    return edges;
  }

  /**
   * Resolve a relative import path to an absolute project path
   * Handles ../  and ./  paths
   */
  private resolveRelativeImport(
    fromFile: string,
    importPath: string,
    projectRoot: string,
  ): string {
    // Remove file extension from import path if present
    const cleanImportPath = importPath.replace(/\.(ts|tsx|js|jsx|mjs|py)$/, '');

    // Calculate the directory of the importing file
    const fromDir = path.dirname(path.resolve(projectRoot, fromFile));

    // Resolve the import path relative to the importing file
    const resolved = path.resolve(fromDir, cleanImportPath);

    // Make it relative to project root
    const relativeToRoot = path.relative(projectRoot, resolved);

    // Normalize to forward slashes
    return relativeToRoot.replace(/\\/g, '/');
  }

  /**
   * Get all imports that cross layer boundaries
   */
  getCrossLayerImports(
    importGraph: ImportGraph,
    fileLayerMap: Map<string, string | null>,
  ): Array<{
    fromFile: string;
    fromLayer: string | null;
    toPath: string;
    toLayer: string | null;
    edge: ImportEdge;
  }> {
    const crossLayerImports: Array<{
      fromFile: string;
      fromLayer: string | null;
      toPath: string;
      toLayer: string | null;
      edge: ImportEdge;
    }> = [];

    for (const [filePath, edges] of importGraph.edges) {
      const fromLayer = fileLayerMap.get(filePath) || null;

      for (const edge of edges) {
        if (edge.isExternal) continue; // Skip external (node_modules) imports

        const targetPath = edge.resolvedPath || edge.importPath;
        const toLayer = fileLayerMap.get(targetPath) || null;

        if (fromLayer && toLayer && fromLayer !== toLayer) {
          crossLayerImports.push({
            fromFile: filePath,
            fromLayer,
            toPath: targetPath,
            toLayer,
            edge,
          });
        }
      }
    }

    return crossLayerImports;
  }

  /**
   * Cleanup AST parser resources
   */
  cleanup(): void {
    this.astParser.cleanup();
  }
}
