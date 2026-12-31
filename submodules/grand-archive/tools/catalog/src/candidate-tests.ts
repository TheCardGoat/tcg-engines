import { readdir } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

/**
 * An index of value references for reviewers, not an assertion that a particular
 * behavior is covered. Resolve local import bindings without loading the registry.
 */
export async function candidateTestReferences(directory: string): Promise<Map<string, string[]>> {
  const files = (await readdir(directory))
    .filter((name) => /^candidate-.*\.test\.ts$/u.test(name))
    .sort();
  const program = ts.createProgram(
    files.map((name) => path.join(directory, name)),
    {
      noLib: true,
      noResolve: true,
      noEmit: true,
      types: [],
      target: ts.ScriptTarget.ESNext,
    },
  );
  const checker = program.getTypeChecker();
  const byExport = new Map<string, string[]>();
  for (const file of program.getSourceFiles()) {
    const imports = new Map<ts.Symbol, string>();
    for (const node of file.statements) {
      if (
        !ts.isImportDeclaration(node) ||
        !ts.isStringLiteral(node.moduleSpecifier) ||
        node.moduleSpecifier.text !== "./testing/review-set.ts" ||
        node.importClause?.isTypeOnly
      )
        continue;
      const named = node.importClause?.namedBindings;
      if (!named || !ts.isNamedImports(named)) continue;
      for (const binding of named.elements) {
        if (binding.isTypeOnly) continue;
        const symbol = checker.getSymbolAtLocation(binding.name);
        if (symbol) imports.set(symbol, (binding.propertyName ?? binding.name).text);
      }
    }
    const used = new Set<string>();
    function visit(node: ts.Node): void {
      if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        ["skip", "todo"].includes(node.expression.name.text)
      )
        return;
      if (ts.isIdentifier(node)) {
        const symbol = ts.isShorthandPropertyAssignment(node.parent)
          ? checker.getShorthandAssignmentValueSymbol(node.parent)
          : checker.getSymbolAtLocation(node);
        const exported = symbol && imports.get(symbol);
        if (exported) used.add(exported);
      }
      ts.forEachChild(node, visit);
    }
    visit(file);
    for (const name of used) {
      const refs = byExport.get(name) ?? [];
      refs.push(path.basename(file.fileName));
      byExport.set(name, refs);
    }
  }
  return byExport;
}
