import ts from "typescript";

// The formatter wraps long exports and leaves trailing commas. Read only the
// literal data in the module, so quotes or braces in card text stay intact.
function readI18nLiteral(expr: ts.Expression, file: ts.SourceFile): unknown {
  if (ts.isStringLiteralLike(expr)) return expr.text;
  if (
    ts.isArrayLiteralExpression(expr) &&
    expr.end > expr.elements.end &&
    file.text[expr.end - 1] === "]"
  ) {
    return expr.elements.map((item) => readI18nLiteral(item, file));
  }
  if (
    ts.isObjectLiteralExpression(expr) &&
    expr.end > expr.properties.end &&
    file.text[expr.end - 1] === "}"
  ) {
    return Object.fromEntries(
      expr.properties.map((prop) => {
        if (
          !ts.isPropertyAssignment(prop) ||
          !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))
        ) {
          throw new Error("Expected a literal property in card translations");
        }
        return [prop.name.text, readI18nLiteral(prop.initializer, file)];
      }),
    );
  }
  throw new Error("Unsupported card translation value");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Also accepts files which still need a Spanish entry. */
export function readTranslationModule(content: string): {
  start: number;
  end: number;
  value: Record<string, unknown>;
} {
  const file = ts.createSourceFile("locale.ts", content, ts.ScriptTarget.Latest);
  for (const statement of file.statements) {
    if (
      !ts.isVariableStatement(statement) ||
      !statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    )
      continue;
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || !name.text.endsWith("I18n") || !initializer) continue;
      const value = readI18nLiteral(initializer, file);
      if (isRecord(value)) {
        return { start: initializer.getStart(file), end: initializer.end, value };
      }
    }
  }
  throw new Error("Missing card translation object");
}
