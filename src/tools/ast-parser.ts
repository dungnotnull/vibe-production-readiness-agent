/**
 * AST Parser — TypeScript/JavaScript AST analysis using ts-morph
 */

import { Project, SourceFile, SyntaxKind } from 'ts-morph';
import type { ImportEdge } from '../types';

export class AstParser {
  private project: Project;

  constructor() {
    this.project = new Project({
      useInMemoryFileSystem: true,
      compilerOptions: {
        strict: true,
        esModuleInterop: true,
        target: 99, // ESNext
        module: 99, // ESNext
      },
    });
  }

  /**
   * Parse a TypeScript/JavaScript file and extract imports
   */
  extractImports(filePath: string, content: string): ImportEdge[] {
    const sourceFile = this.project.createSourceFile(filePath, content, { overwrite: true });
    const edges: ImportEdge[] = [];

    const importDeclarations = sourceFile.getImportDeclarations();
    for (const imp of importDeclarations) {
      const moduleSpecifier = imp.getModuleSpecifierValue();
      const isExternal = this.isExternalImport(moduleSpecifier);

      const namedImports = imp.getNamedImports();
      const defaultImport = imp.getDefaultImport();
      const namespaceImport = imp.getNamespaceImport();

      const importedSymbols: string[] = [];
      let importType: ImportEdge['importType'] = 'named';

      if (namespaceImport) {
        importedSymbols.push(namespaceImport.getText());
        importType = 'namespace';
      } else if (defaultImport && namedImports.length > 0) {
        importedSymbols.push(defaultImport.getText());
        namedImports.forEach((n) => importedSymbols.push(n.getName()));
        importType = 'named';
      } else if (defaultImport) {
        importedSymbols.push(defaultImport.getText());
        importType = 'default';
      } else {
        namedImports.forEach((n) => importedSymbols.push(n.getName()));
        importType = 'named';
      }

      // Check if it's a type-only import
      if (imp.isTypeOnly()) {
        importType = 'type';
      }

      edges.push({
        fromFile: filePath,
        importPath: moduleSpecifier,
        isExternal,
        importedSymbols,
        importType,
      });
    }

    return edges;
  }

  /**
   * Check if an import path is external (node_modules) vs internal (project)
   */
  private isExternalImport(importPath: string): boolean {
    // External: doesn't start with . or / and isn't a relative path
    return !importPath.startsWith('.') && !importPath.startsWith('/');
  }

  /**
   * Get a source file object for deeper analysis
   */
  parseSourceFile(filePath: string, content: string): SourceFile {
    return this.project.createSourceFile(filePath, content, { overwrite: true });
  }

  /**
   * Detect missing await on async calls in a source file
   */
  detectMissingAwait(filePath: string, content: string): Array<{ line: number; code: string }> {
    const sourceFile = this.parseSourceFile(filePath, content);
    const results: Array<{ line: number; code: string }> = [];

    // Walk through variable declarations where the initializer is an awaitable call
    sourceFile.getVariableDeclarations().forEach((decl) => {
      const initializer = decl.getInitializer();
      if (!initializer) return;

      // Check if parent is inside an async function
      const asyncFn = decl.getFirstAncestorByKind(SyntaxKind.AsyncKeyword)
        || decl.getFirstAncestorByKind(SyntaxKind.ArrowFunction)
        || decl.getFirstAncestorByKind(SyntaxKind.FunctionDeclaration);

      if (!asyncFn) return;

      // Check if the initializer is a call expression that looks async
      if (initializer.getKind() === SyntaxKind.CallExpression) {
        const callText = initializer.getText();
        // Heuristic: function names that suggest async behavior
        const asyncPatterns = /^(get|fetch|find|query|create|update|delete|save|load|read|write|send|request|execute|perform|handle|process|validate)/i;
        if (asyncPatterns.test(callText)) {
          // Check if there's an await keyword before it
          const parent = decl.getVariableStatement();
          if (parent && !parent.getText().includes('await ' + callText.slice(0, 20))) {
            // This is a potential missing await — needs LLM confirmation
            results.push({
              line: decl.getStartLineNumber(),
              code: decl.getText(),
            });
          }
        }
      }
    });

    return results;
  }

  /**
   * Detect empty catch blocks
   */
  detectEmptyCatch(filePath: string, content: string): Array<{ line: number; code: string }> {
    const sourceFile = this.parseSourceFile(filePath, content);
    const results: Array<{ line: number; code: string }> = [];

    sourceFile.getDescendantsOfKind(SyntaxKind.CatchClause).forEach((catchClause: any) => {
      const block = catchClause.getBlock();
      const statements = block.getStatements();

      if (statements.length === 0) {
        results.push({
          line: catchClause.getStartLineNumber(),
          code: catchClause.getText(),
        });
      } else if (
        statements.length === 1 &&
        (statements[0].getKind() === SyntaxKind.EmptyStatement ||
          statements[0].getText().trim() === '' ||
          statements[0].getText().trim().startsWith('//'))
      ) {
        // Catch with only a comment — still suspicious
        results.push({
          line: catchClause.getStartLineNumber(),
          code: catchClause.getText(),
        });
      }
    });

    return results;
  }

  /**
   * Detect console.log statements
   */
  detectConsoleLog(filePath: string, content: string): Array<{ line: number }> {
    const sourceFile = this.parseSourceFile(filePath, content);
    const results: Array<{ line: number }> = [];

    sourceFile.getDescendantsOfKind(SyntaxKind.CallExpression).forEach((call) => {
      const expression = call.getExpression();
      if (expression.getText() === 'console.log') {
        results.push({ line: call.getStartLineNumber() });
      }
    });

    return results;
  }

  /**
   * Detect unreachable code after return/throw
   */
  detectUnreachableCode(filePath: string, content: string): Array<{ line: number; code: string }> {
    const sourceFile = this.parseSourceFile(filePath, content);
    const results: Array<{ line: number; code: string }> = [];

    sourceFile.getDescendantsOfKind(SyntaxKind.Block).forEach((block: any) => {
      const statements = block.getStatements();
      for (let i = 0; i < statements.length - 1; i++) {
        const stmt = statements[i];
        if (
          stmt.getKind() === SyntaxKind.ReturnStatement ||
          stmt.getKind() === SyntaxKind.ThrowStatement
        ) {
          // Next statement is unreachable
          const nextStmt = statements[i + 1];
          results.push({
            line: nextStmt.getStartLineNumber(),
            code: nextStmt.getText().slice(0, 80),
          });
        }
      }
    });

    return results;
  }

  /**
   * Clean up project source files to free memory
   */
  cleanup(): void {
    // Create a fresh project to release memory
    this.project = new Project({
      useInMemoryFileSystem: true,
      compilerOptions: {
        strict: true,
        esModuleInterop: true,
        target: 99,
        module: 99,
      },
    });
  }
}
