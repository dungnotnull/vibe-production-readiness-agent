/**
 * Blueprint Parser - Load, validate, and parse Architecture Blueprint files
 */

import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { z } from 'zod';
import type {
  ParsedBlueprint,
  BlueprintConfig,
  LayerDefinition,
  DependencyRule,
  CustomRule,
  ArchitectureStyle,
  LayerName,
} from '../../types';

const CustomRuleSchema = z.object({
  id: z.string(),
  description: z.string(),
  severity: z.enum(['BLOCKER', 'HIGH', 'MEDIUM', 'LOW']),
  pattern: z.string().optional(),
  fileScope: z.string().optional(),
  files: z.array(z.string()).optional(),
  checkType: z.string().optional(),
});

const LayerDefinitionSchema = z.object({
  description: z.string(),
  paths: z.array(z.string()),
  allowedImportsFrom: z.array(z.string()),
  forbiddenImportsFrom: z.array(z.string()),
  forbiddenExternals: z.array(z.string()).optional(),
});

const BlueprintConfigSchema = z.object({
  name: z.string(),
  architectureStyle: z.enum(['hexagonal', 'clean', 'ddd', 'layered', 'custom']),
  layers: z.record(z.string(), LayerDefinitionSchema),
  customRules: z.array(CustomRuleSchema).optional(),
  approvedExternalDependencies: z.record(z.string(), z.array(z.string())).optional(),
  exceptions: z.array(z.object({
    path: z.string(),
    ruleIds: z.array(z.string()),
    reason: z.string(),
  })).optional(),
});

export class BlueprintParser {
  parseFile(filePath: string): ParsedBlueprint {
    const content = fs.readFileSync(filePath, 'utf-8');
    return this.parseContent(content, filePath);
  }

  parseContent(content: string, sourcePath?: string): ParsedBlueprint {
    const config = this.extractConfig(content, sourcePath);
    return this.buildParsedBlueprint(config);
  }

  private extractConfig(content: string, sourcePath?: string): BlueprintConfig {
    let yamlContent = content;
    if (content.trimStart().startsWith('#')) {
      const yamlBlockMatch = content.match(/```ya?ml\n([\s\S]*?)```/);
      if (yamlBlockMatch) {
        yamlContent = yamlBlockMatch[1];
      } else {
        const lines = content.split('\n');
        const yamlStartIndex = lines.findIndex((line, i) =>
          i > 0 && !line.startsWith('#') && line.trim() !== '' && !line.startsWith('---')
        );
        if (yamlStartIndex > 0) {
          yamlContent = lines.slice(yamlStartIndex).join('\n');
        } else {
          yamlContent = lines.filter((line) => !line.startsWith('#') || line.includes(':')).join('\n');
        }
      }
    }

    const rawConfig = yaml.load(yamlContent) as any;
    const validated = BlueprintConfigSchema.parse(rawConfig);

    const layers: Record<string, any> = {};
    for (const [name, def] of Object.entries(validated.layers)) {
      layers[name] = def;
    }

    return {
      ...validated,
      layers: layers as any,
    };
  }

  private buildParsedBlueprint(config: BlueprintConfig): ParsedBlueprint {
    const layers = new Map<LayerName, LayerDefinition>();
    const layerPathPatterns = new Map<LayerName, RegExp[]>();
    const dependencyRules: DependencyRule[] = [];

    const layerEntries = Object.entries(config.layers) as [string, any][];

    for (const [layerName, layerDefRaw] of layerEntries) {
      const layerDef: LayerDefinition = {
        name: layerName,
        description: layerDefRaw.description || '',
        paths: layerDefRaw.paths || [],
        allowedImportsFrom: layerDefRaw.allowedImportsFrom || [],
        forbiddenImportsFrom: layerDefRaw.forbiddenImportsFrom || [],
        forbiddenExternals: layerDefRaw.forbiddenExternals,
      };
      layers.set(layerName, layerDef);

      const patterns = layerDef.paths.map((p: string) => this.globToRegex(p));
      layerPathPatterns.set(layerName, patterns);

      for (const allowedPath of layerDef.allowedImportsFrom) {
        const targetLayer = this.resolveLayerName(allowedPath, layerEntries);
        if (targetLayer) {
          dependencyRules.push({ fromLayer: layerName, toLayer: targetLayer, type: 'ALLOWED' });
        }
      }

      for (const forbiddenPath of layerDef.forbiddenImportsFrom) {
        const targetLayer = this.resolveLayerName(forbiddenPath, layerEntries);
        if (targetLayer) {
          dependencyRules.push({ fromLayer: layerName, toLayer: targetLayer, type: 'FORBIDDEN' });
        }
      }
    }

    const approvedExternals = new Map<LayerName, string[]>();
    if (config.approvedExternalDependencies) {
      for (const [layerName, deps] of Object.entries(config.approvedExternalDependencies)) {
        approvedExternals.set(layerName, deps as string[]);
      }
    }

    return {
      name: config.name,
      style: config.architectureStyle,
      layers,
      layerPathPatterns,
      dependencyRules,
      customRules: config.customRules || [],
      approvedExternals,
      exceptions: config.exceptions || [],
    };
  }

  private resolveLayerName(pathPattern: string, layerEntries: [string, any][]): LayerName | null {
    for (const [layerName, layerDefRaw] of layerEntries) {
      const layerDef = layerDefRaw as any;
      if (layerDef.paths && layerDef.paths.some((p: string) => p === pathPattern)) {
        return layerName;
      }
    }
    for (const [layerName] of layerEntries) {
      if (pathPattern.includes(`/${layerName}/`) || pathPattern.includes(layerName)) {
        return layerName;
      }
    }
    return null;
  }

  private globToRegex(glob: string): RegExp {
    let pattern = glob
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '§§DOUBLESTAR§§')
      .replace(/\*/g, '[^/]*')
      .replace(/§§DOUBLESTAR§§/g, '.*')
      .replace(/\?/g, '[^/]');
    return new RegExp(`^${pattern}$`);
  }

  resolveFileToLayer(filePath: string, blueprint: ParsedBlueprint): LayerName | null {
    const normalizedPath = filePath.replace(/\\/g, '/');
    for (const [layerName, patterns] of blueprint.layerPathPatterns) {
      for (const pattern of patterns) {
        if (pattern.test(normalizedPath)) {
          return layerName;
        }
      }
    }
    return null;
  }

  isImportAllowed(fromLayer: LayerName, toLayer: LayerName, blueprint: ParsedBlueprint): boolean {
    if (fromLayer === toLayer) return true;
    const forbiddenRule = blueprint.dependencyRules.find(
      (r) => r.fromLayer === fromLayer && r.toLayer === toLayer && r.type === 'FORBIDDEN',
    );
    if (forbiddenRule) return false;
    const allowedRule = blueprint.dependencyRules.find(
      (r) => r.fromLayer === fromLayer && r.toLayer === toLayer && r.type === 'ALLOWED',
    );
    if (allowedRule) return true;

    const fromLayerDef = blueprint.layers.get(fromLayer);
    if (fromLayerDef) {
      if (fromLayerDef.allowedImportsFrom.length > 0) {
        const toLayerDef = blueprint.layers.get(toLayer);
        if (toLayerDef) {
          return toLayerDef.paths.some((p: string) => fromLayerDef.allowedImportsFrom.includes(p));
        }
      }
      const toLayerDef = blueprint.layers.get(toLayer);
      if (toLayerDef) {
        return !toLayerDef.paths.some((p: string) => fromLayerDef.forbiddenImportsFrom.includes(p));
      }
    }
    return true;
  }

  isExternalApproved(layerName: LayerName, packageName: string, blueprint: ParsedBlueprint): boolean {
    const approved = blueprint.approvedExternals.get(layerName);
    if (!approved) return false;
    return approved.includes(packageName);
  }

  getForbiddenExternals(layerName: LayerName, blueprint: ParsedBlueprint): string[] {
    const layerDef = blueprint.layers.get(layerName);
    return layerDef?.forbiddenExternals || [];
  }
}
