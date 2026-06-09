import { logger } from '../../tools/logger';
/**
 * Blueprint Auto-Detection — Detect architecture style from directory tree
 * When no ARCHITECTURE-BLUEPRINT.md exists, scan the project and suggest a Blueprint
 */

import * as fs from 'fs';
import * as path from 'path';
import type { ArchitectureStyle, ParsedBlueprint, BlueprintConfig, LayerDefinition } from '../../types';
import { BlueprintParser } from '../blueprint-parser';

interface DetectionResult {
  detectedStyle: ArchitectureStyle;
  confidence: number;
  detectedLayers: Map<string, string[]>; // layer name → detected paths
  suggestedBlueprint: string; // path to suggested template
  framework: string;
}

export class BlueprintAutoDetector {
  /**
   * Detect architecture style from a project directory
   */
  detect(projectRoot: string): DetectionResult {
    const dirStructure = this.scanDirectoryTree(projectRoot);
    const packageJson = this.readPackageJson(projectRoot);
    const pyproject = this.readPyprojectToml(projectRoot);

    const framework = this.detectFramework(packageJson, pyproject);
    const style = this.detectArchitectureStyle(dirStructure, framework);
    const layers = this.detectLayers(dirStructure, style);
    const confidence = this.calculateConfidence(dirStructure, style);

    const suggestedBlueprint = this.getSuggestedTemplatePath(style);

    return {
      detectedStyle: style,
      confidence,
      detectedLayers: layers,
      suggestedBlueprint,
      framework,
    };
  }

  /**
   * Generate a Blueprint from detection results
   */
  generateBlueprint(detection: DetectionResult, projectRoot: string): ParsedBlueprint {
    // Load the suggested template and customize it
    const templatePath = path.resolve(
      path.dirname(path.dirname(__dirname)),
      'blueprints',
      detection.suggestedBlueprint,
    );

    if (fs.existsSync(templatePath)) {
      const parser = new BlueprintParser();
      return parser.parseFile(templatePath);
    }

    // Fallback: generate a generic blueprint
    return this.generateGenericBlueprint(detection, projectRoot);
  }

  /**
   * Scan directory tree (top 3 levels)
   */
  private scanDirectoryTree(root: string): Map<string, string[]> {
    const structure = new Map<string, string[]>();

    const scan = (dir: string, depth: number) => {
      if (depth > 3) return;

      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);
        structure.set(dir, dirs);

        for (const subdir of dirs) {
          if (['node_modules', '.git', 'dist', 'build', '__pycache__', '.next', 'venv'].includes(subdir)) {
            continue;
          }
          scan(path.join(dir, subdir), depth + 1);
        }
      } catch {
        // Permission denied or not a directory
      }
    };

    scan(root, 0);
    return structure;
  }

  /**
   * Read and parse package.json
   */
  private readPackageJson(root: string): Record<string, unknown> | null {
    const pkgPath = path.join(root, 'package.json');
    if (!fs.existsSync(pkgPath)) return null;
    try {
      return JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    } catch {
      return null;
    }
  }

  /**
   * Read pyproject.toml (simplified — just check existence and basic patterns)
   */
  private readPyprojectToml(root: string): string | null {
    const pyPath = path.join(root, 'pyproject.toml');
    if (!fs.existsSync(pyPath)) return null;
    try {
      return fs.readFileSync(pyPath, 'utf-8');
    } catch {
      return null;
    }
  }

  /**
   * Detect framework from package.json or pyproject.toml
   */
  private detectFramework(
    packageJson: Record<string, unknown> | null,
    pyproject: string | null,
  ): string {
    if (packageJson) {
      const deps = {
        ...(packageJson.dependencies as Record<string, string> || {}),
        ...(packageJson.devDependencies as Record<string, string> || {}),
      };

      if (deps['@nestjs/core']) return 'nestjs';
      if (deps['next']) return 'nextjs';
      if (deps['express']) return 'express';
      if (deps['fastify']) return 'fastify';
    }

    if (pyproject) {
      if (pyproject.includes('fastapi')) return 'fastapi';
      if (pyproject.includes('django')) return 'django';
      if (pyproject.includes('flask')) return 'flask';
    }

    return 'unknown';
  }

  /**
   * Detect architecture style from directory structure and framework
   */
  private detectArchitectureStyle(
    structure: Map<string, string[]>,
    framework: string,
  ): ArchitectureStyle {
    const allDirs = this.flattenDirectories(structure);

    // Check for DDD patterns
    if (allDirs.some((d) => /domain|entities|aggregates|value-objects/i.test(d))) {
      if (framework === 'fastapi' || framework === 'django') return 'ddd';
      return 'ddd';
    }

    // Check for hexagonal patterns
    if (allDirs.some((d) => /ports|adapters|infrastructure/i.test(d))) {
      return 'hexagonal';
    }

    // Check for Next.js patterns
    if (framework === 'nextjs') {
      return 'custom'; // Next.js App Router is its own pattern
    }

    // Check for clean architecture patterns
    if (
      allDirs.some((d) => /use-cases|usecases|interactors/i.test(d)) &&
      allDirs.some((d) => /entities|core/i.test(d))
    ) {
      return 'clean';
    }

    // Check for layered patterns
    if (
      allDirs.some((d) => /controllers|routes|api/i.test(d)) &&
      allDirs.some((d) => /services|repositories/i.test(d))
    ) {
      return 'layered';
    }

    // Default to generic clean
    return 'clean';
  }

  /**
   * Detect layer assignments from directory structure
   */
  private detectLayers(
    structure: Map<string, string[]>,
    style: ArchitectureStyle,
  ): Map<string, string[]> {
    const layers = new Map<string, string[]>();
    const allDirs = this.flattenDirectories(structure);

    const layerPatterns: Record<string, RegExp> = {
      domain: /(?:^|\/)(domain|entities|core|aggregates|value-objects)(\/|$)/i,
      application: /(?:^|\/)(application|use-cases|usecases|services|interactors|ports|handlers)(\/|$)/i,
      infrastructure: /(?:^|\/)(infrastructure|adapters|database|repositories|persistence|db)(\/|$)/i,
      presentation: /(?:^|\/)(controllers|routes|api|http|views|resolvers|presentation)(\/|$)/i,
    };

    for (const [layerName, pattern] of Object.entries(layerPatterns)) {
      const matchingDirs = allDirs.filter((d) => pattern.test(d));
      if (matchingDirs.length > 0) {
        layers.set(layerName, matchingDirs);
      }
    }

    return layers;
  }

  /**
   * Calculate confidence score for the detection
   */
  private calculateConfidence(structure: Map<string, string[]>, style: ArchitectureStyle): number {
    const allDirs = this.flattenDirectories(structure);
    let score = 0;

    // Points for each recognized directory pattern
    const knownPatterns = [
      /domain/i, /entities/i, /use-cases/i, /services/i,
      /infrastructure/i, /adapters/i, /controllers/i, /routes/i,
      /repositories/i, /ports/i, /core/i,
    ];

    for (const pattern of knownPatterns) {
      if (allDirs.some((d) => pattern.test(d))) {
        score += 0.1;
      }
    }

    return Math.min(score, 1.0);
  }

  /**
   * Get suggested Blueprint template path
   */
  private getSuggestedTemplatePath(style: ArchitectureStyle): string {
    const templateMap: Record<ArchitectureStyle, string> = {
      hexagonal: 'BLUEPRINT-nodejs-hexagonal.md',
      ddd: 'BLUEPRINT-python-ddd.md',
      clean: 'BLUEPRINT-generic-clean.md',
      layered: 'BLUEPRINT-nodejs-hexagonal.md',
      custom: 'BLUEPRINT-nextjs-fullstack.md',
    };

    return templateMap[style] || 'BLUEPRINT-generic-clean.md';
  }

  /**
   * Generate a generic Blueprint when no template matches
   */
  private generateGenericBlueprint(detection: DetectionResult, projectRoot: string): ParsedBlueprint {
    const parser = new BlueprintParser();
    const config: BlueprintConfig = {
      name: `${detection.framework} Project`,
      architectureStyle: detection.detectedStyle,
      layers: {},
    };

    // Generate layer definitions from detected directories
    for (const [layerName, paths] of detection.detectedLayers) {
      (config.layers as any)[layerName] = {
        description: `Auto-detected ${layerName} layer`,
        paths,
        allowedImportsFrom: this.getDefaultAllowedImports(layerName),
        forbiddenImportsFrom: this.getDefaultForbiddenImports(layerName),
        forbiddenExternals: this.getDefaultForbiddenExternals(layerName),
      };
    }

    return parser.parseContent(JSON.stringify(config));
  }

  private flattenDirectories(structure: Map<string, string[]>): string[] {
    const result: string[] = [];
    for (const [parent, dirs] of structure) {
      for (const dir of dirs) {
        result.push(`${parent}/${dir}`);
      }
    }
    return result;
  }

  private getDefaultAllowedImports(layer: string): string[] {
    switch (layer) {
      case 'domain': return [];
      case 'application': return ['src/domain/**'];
      case 'infrastructure': return ['src/domain/**', 'src/application/**'];
      case 'presentation': return ['src/application/**'];
      default: return [];
    }
  }

  private getDefaultForbiddenImports(layer: string): string[] {
    switch (layer) {
      case 'domain': return ['src/infrastructure/**', 'src/presentation/**'];
      case 'application': return ['src/infrastructure/**', 'src/presentation/**'];
      case 'infrastructure': return [];
      case 'presentation': return ['src/domain/**', 'src/infrastructure/**'];
      default: return [];
    }
  }

  private getDefaultForbiddenExternals(layer: string): string[] {
    if (layer === 'domain') return ['typeorm', 'prisma', 'mongoose', 'express', 'axios'];
    return [];
  }
}
