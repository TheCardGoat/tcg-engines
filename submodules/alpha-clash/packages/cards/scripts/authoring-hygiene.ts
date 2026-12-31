import ts from "typescript";

const printingKeys = new Set([
  "rarity",
  "setCode",
  "collectorNumber",
  "groupId",
  "productId",
  "setName",
  "imageUrl",
  "artId",
  "boardImageUrl",
  "printingId",
  "printings",
]);
const counterKeys = new Set(["counter", "hasCounter", "withoutCounter", "perCounter"]);

/** Inspect syntax: player-facing text, comments and formatting are not code. */
export function authoringIssues(source: string, file: string) {
  const root = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const findings: { line: number; message: string }[] = [];
  const report = (node: ts.Node, message: string) => {
    const { line } = root.getLineAndCharacterOfPosition(node.getStart(root));
    findings.push({ line: line + 1, message });
  };
  function visit(node: ts.Node) {
    if (
      ts.isPropertyAssignment(node) ||
      ts.isPropertySignature(node) ||
      ts.isShorthandPropertyAssignment(node)
    ) {
      const key = ts.isComputedPropertyName(node.name) ? node.name.expression : node.name;
      if (ts.isStringLiteralLike(key) || ts.isIdentifier(key)) {
        if (printingKeys.has(key.text))
          report(node, "printing metadata in the rules plane: " + key.text);
        if (
          counterKeys.has(key.text) &&
          ts.isPropertyAssignment(node) &&
          ts.isStringLiteralLike(node.initializer) &&
          node.initializer.text.toLowerCase() !== node.initializer.text
        )
          report(node, "use lower-case counter keys: " + node.initializer.text);
      }
    }
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) {
      let value = node.expression;
      while (ts.isParenthesizedExpression(value)) value = value.expression;
      if (
        node.type.kind === ts.SyntaxKind.AnyKeyword ||
        ((ts.isAsExpression(value) || ts.isTypeAssertionExpression(value)) &&
          value.type.kind === ts.SyntaxKind.UnknownKeyword)
      )
        report(node, "type erasure is banned");
    }
    if (ts.isNonNullExpression(node)) report(node, "type erasure is banned");
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const module = node.moduleSpecifier.text;
      if (module.includes("/generated/") && !module.includes("/generated/card-identities/"))
        report(node, "authored modules may only import generated card identities");
    }
    ts.forEachChild(node, visit);
  }
  visit(root);
  return findings;
}
