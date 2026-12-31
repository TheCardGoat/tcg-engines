import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

export function signGenerated(source) {
  return (
    "// Generated source SHA-256 " +
    createHash("sha256").update(source).digest("hex") +
    "\n" +
    source
  );
}

export function unchangedGenerated(source) {
  return (
    source.startsWith("// Generated source SHA-256 ") &&
    signGenerated(source.slice(source.indexOf("\n") + 1)) === source
  );
}

// Read literal metadata only. Authored abilities, helper calls, comments and
// their imports stay in the original source and never execute in the importer.
function value(node) {
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken)
    return -value(node.operand);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(value);
  if (ts.isObjectLiteralExpression(node))
    return Object.fromEntries(
      node.properties
        .filter((p) => p.name?.text !== "abilities")
        .map((p) => [p.name.text, value(p.initializer)]),
    );
  throw new Error("Non-literal card metadata: " + node.getText().slice(0, 100));
}

export function readDefinition(file, source) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const object = tree.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => s.declarationList.declarations)
    .map((d) => d.initializer)
    .find(
      (n) => n && ts.isSatisfiesExpression(n) && /^Swu\w+Card$/.test(n.type.getText()),
    )?.expression;
  if (!object || !ts.isObjectLiteralExpression(object))
    throw new Error("Missing card literal in " + file);
  const card = value(object);
  const prints = object.properties.find((p) => p.name?.text === "printings")?.initializer;
  if (!card.id || !card.setId || !prints || !ts.isArrayLiteralExpression(prints))
    throw new Error("Missing card identity in " + file);
  const start = prints.getStart();
  const end = prints.end;
  return {
    card,
    source,
    withPrintings: (next) => source.slice(0, start) + JSON.stringify(next) + source.slice(end),
  };
}

export async function readExisting(root) {
  const entries = new Map();
  const index = await fs.readFile(path.join(root, "index.ts"), "utf8");
  const names = new Map(
    [...index.matchAll(/^import (\w+) from "\.\/([^"]+\.ts)";/gm)].map(([, name, file]) => [
      file,
      name,
    ]),
  );
  const files = (await fs.readdir(root, { recursive: true })).filter(
    (file) => file.endsWith(".ts") && file !== "index.ts",
  );
  for (const relativePath of files.sort()) {
    const file = path.join(root, relativePath);
    const definition = readDefinition(file, await fs.readFile(file, "utf8"));
    const id = definition.card.id;
    if (entries.has(id)) throw new Error("Duplicate local card " + id);
    entries.set(id, { ...definition, relativePath, exportName: names.get(relativePath) });
  }
  return entries;
}
