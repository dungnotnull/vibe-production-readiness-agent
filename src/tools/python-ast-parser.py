# Python AST Parser Sidecar
# Analyzes Python source files for imports, async issues, and code patterns
# Called via subprocess from the TypeScript agent

import ast
import sys
import json
from typing import Dict, List, Optional, Any


def extract_imports(filepath: str) -> List[Dict[str, Any]]:
    """Extract all import statements from a Python file."""
    with open(filepath, 'r', encoding='utf-8') as f:
        source = f.read()

    tree = ast.parse(source, filename=filepath)
    imports = []

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.append({
                    'type': 'import',
                    'module': alias.name,
                    'name': alias.asname or alias.name,
                    'line': node.lineno,
                    'is_external': not alias.name.startswith('.'),
                })
        elif isinstance(node, ast.ImportFrom):
            module = node.module or ''
            for alias in node.names:
                imports.append({
                    'type': 'from_import',
                    'module': module,
                    'name': alias.asname or alias.name,
                    'line': node.lineno,
                    'is_external': not module.startswith('.') if module else True,
                })

    return imports


def detect_missing_await(filepath: str) -> List[Dict[str, Any]]:
    """Detect async function calls that are missing await."""
    with open(filepath, 'r', encoding='utf-8') as f:
        source = f.read()

    tree = ast.parse(source, filename=filepath)
    issues = []

    for node in ast.walk(tree):
        if isinstance(node, ast.AsyncFunctionDef):
            for child in ast.walk(node):
                if isinstance(child, ast.Assign):
                    for target in child.targets:
                        # Check if the value is an async call without await
                        if isinstance(child.value, ast.Call):
                            func_name = _get_func_name(child.value)
                            if func_name and _looks_async(func_name):
                                # Check if there's an await
                                if not isinstance(child.value, ast.Await):
                                    issues.append({
                                        'line': child.lineno,
                                        'type': 'missing_await',
                                        'code': ast.unparse(child) if hasattr(ast, 'unparse') else source.split('\n')[child.lineno - 1].strip(),
                                        'function': func_name,
                                    })

    return issues


def detect_empty_except(filepath: str) -> List[Dict[str, Any]]:
    """Detect empty except blocks (bare except or except with only pass)."""
    with open(filepath, 'r', encoding='utf-8') as f:
        source = f.read()

    tree = ast.parse(source, filename=filepath)
    issues = []

    for node in ast.walk(tree):
        if isinstance(node, ast.ExceptHandler):
            body_lines = [n for n in node.body if not isinstance(n, ast.Pass)]
            if len(node.body) == 1 and isinstance(node.body[0], ast.Pass):
                issues.append({
                    'line': node.lineno,
                    'type': 'empty_except',
                    'code': f'except {node.type and ast.unparse(node.type) or ""}{node.name and f" as {node.name}" or ""}: pass',
                })
            elif len(body_lines) == 0:
                # Only comments in except block
                issues.append({
                    'line': node.lineno,
                    'type': 'silent_error_swallow',
                    'code': f'except {node.type and ast.unparse(node.type) or ""}: # only comments',
                })

    return issues


def detect_print_statements(filepath: str) -> List[Dict[str, Any]]:
    """Detect print() statements in production code."""
    with open(filepath, 'r', encoding='utf-8') as f:
        source = f.read()

    tree = ast.parse(source, filename=filepath)
    issues = []

    for node in ast.walk(tree):
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id == 'print':
                issues.append({
                    'line': node.lineno,
                    'type': 'print_statement',
                    'code': ast.unparse(node) if hasattr(ast, 'unparse') else 'print(...)',
                })

    return issues


def detect_sync_in_async(filepath: str) -> List[Dict[str, Any]]:
    """Detect synchronous blocking calls in async functions."""
    with open(filepath, 'r', encoding='utf-8') as f:
        source = f.read()

    tree = ast.parse(source, filename=filepath)
    issues = []

    sync_blocking_modules = {
        'time': ['sleep'],
        'sqlite3': ['connect'],
        'requests': ['get', 'post', 'put', 'delete', 'patch'],
    }

    for node in ast.walk(tree):
        if isinstance(node, ast.AsyncFunctionDef):
            for child in ast.walk(node):
                if isinstance(child, ast.Call):
                    # time.sleep() in async function
                    if (isinstance(child.func, ast.Attribute) and
                        isinstance(child.func.value, ast.Name) and
                        child.func.value.id == 'time' and
                        child.func.attr == 'sleep'):
                        issues.append({
                            'line': child.lineno,
                            'type': 'sync_in_async',
                            'code': 'time.sleep() in async function — use asyncio.sleep()',
                        })

                    # sqlite3.connect() in async function
                    if (isinstance(child.func, ast.Attribute) and
                        isinstance(child.func.value, ast.Name) and
                        child.func.value.id == 'sqlite3'):
                        issues.append({
                            'line': child.lineno,
                            'type': 'sync_db_in_async',
                            'code': f'sqlite3.{child.func.attr}() in async function — use aiosqlite',
                        })

    return issues


def analyze_file(filepath: str, analysis_types: Optional[List[str]] = None) -> Dict[str, Any]:
    """Run all analyses on a Python file and return results."""
    if analysis_types is None:
        analysis_types = ['imports', 'missing_await', 'empty_except', 'print', 'sync_in_async']

    results = {
        'file': filepath,
        'imports': [],
        'issues': [],
    }

    try:
        if 'imports' in analysis_types:
            results['imports'] = extract_imports(filepath)

        if 'missing_await' in analysis_types:
            results['issues'].extend(detect_missing_await(filepath))

        if 'empty_except' in analysis_types:
            results['issues'].extend(detect_empty_except(filepath))

        if 'print' in analysis_types:
            results['issues'].extend(detect_print_statements(filepath))

        if 'sync_in_async' in analysis_types:
            results['issues'].extend(detect_sync_in_async(filepath))

    except SyntaxError as e:
        results['error'] = f'SyntaxError: {e.msg} at line {e.lineno}'
    except Exception as e:
        results['error'] = f'{type(e).__name__}: {str(e)}'

    return results


def _get_func_name(call_node: ast.Call) -> Optional[str]:
    """Extract function name from a Call node."""
    if isinstance(call_node.func, ast.Name):
        return call_node.func.id
    elif isinstance(call_node.func, ast.Attribute):
        return call_node.func.attr
    return None


def _looks_async(func_name: str) -> bool:
    """Heuristic: does a function name suggest async behavior?"""
    async_prefixes = ['get', 'fetch', 'find', 'query', 'create', 'update', 'delete',
                       'save', 'load', 'read', 'write', 'send', 'request', 'execute',
                       'process', 'validate', 'handle', 'compute', 'calculate', 'await']
    return any(func_name.lower().startswith(p) for p in async_prefixes)


if __name__ == '__main__':
    if len(sys.argv) < 3:
        print('Usage: python python-ast-parser.py <filepath> <analysis_types>')
        print('Analysis types: imports,missing_await,empty_except,print,sync_in_async')
        sys.exit(1)

    filepath = sys.argv[1]
    analysis_types = sys.argv[2].split(',') if sys.argv[2] else None

    result = analyze_file(filepath, analysis_types)
    print(json.dumps(result, indent=2))
