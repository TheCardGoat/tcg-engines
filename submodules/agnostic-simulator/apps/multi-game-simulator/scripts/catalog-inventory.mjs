import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { format } from "vite-plus/fmt";

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const owner = path.resolve(app, "../..");
const shared = path.join(owner, "packages/simulator-ui/src");
const presentation = path.join(owner, "packages/simulator-presentation");
const games = path.join(app, "src/games");
const output = path.join(app, "src/components/component-catalog/component-inventory.json");
const entries = new Map();
const visited = new Set();
const sourceCache = new Map();
const walk = (directory) =>
  fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap((item) =>
      item.isDirectory()
        ? walk(path.join(directory, item.name))
        : [path.join(directory, item.name)],
    );
const source = (file) => {
  if (sourceCache.has(file)) return sourceCache.get(file);
  const ast = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  sourceCache.set(file, ast);
  return ast;
};
function relativeModule(file, specifier) {
  if (!specifier.startsWith(".")) return undefined;
  const base = path.resolve(path.dirname(file), specifier.replace(/\.js$/, ""));
  return [`${base}.tsx`, `${base}.ts`, path.join(base, "index.ts")].find((p) => fs.existsSync(p));
}
// Follow barrels to the implementation and reject type-only declarations even
// when a legacy barrel omitted the explicit `type` keyword.
function componentDeclaration(node) {
  return (
    ts.isFunctionDeclaration(node) ||
    (ts.isClassDeclaration(node) &&
      node.heritageClauses?.some(
        (clause) =>
          clause.token === ts.SyntaxKind.ExtendsKeyword &&
          clause.types.some(({ expression }) =>
            /(?:^|\.)(?:Pure)?Component$/.test(expression.getText()),
          ),
      ))
  );
}
function implementation(file, name, seen = new Set()) {
  const key = `${file}:${name}`;
  if (seen.has(key)) return undefined;
  seen.add(key);
  for (const node of source(file).statements) {
    if (
      componentDeclaration(node) &&
      (node.name?.text === name ||
        (name === "default" &&
          node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword)))
    )
      return file;
    if (
      ts.isVariableStatement(node) &&
      node.declarationList.declarations.some(
        (declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name,
      )
    )
      return file;
    if (!ts.isExportDeclaration(node) || node.isTypeOnly) continue;
    const target =
      node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
        ? relativeModule(file, node.moduleSpecifier.text)
        : file;
    if (!target) continue;
    if (node.exportClause && ts.isNamedExports(node.exportClause)) {
      const exported = node.exportClause.elements.find(
        (entry) => !entry.isTypeOnly && entry.name.text === name,
      );
      if (exported)
        return implementation(target, exported.propertyName?.text ?? exported.name.text, seen);
    } else if (!node.exportClause) {
      const result = implementation(target, name, seen);
      if (result) return result;
    }
  }
  return undefined;
}
const role = (name) =>
  /Provider|Controller|Context$|Collection$|Surface$/.test(name) ? "composition" : "visual";
function componentExport(file, name) {
  if (!/^[A-Z]/.test(name)) return false;
  // Acronyms such as PInfoZone are normal component names. Fully capitalized
  // constants need a component declaration instead of being counted as visuals.
  if (!/^[A-Z0-9_]+$/.test(name)) return true;
  for (const node of source(file).statements) {
    if (componentDeclaration(node) && node.name?.text === name) return true;
    if (!ts.isVariableStatement(node)) continue;
    const declaration = node.declarationList.declarations.find(
      (entry) => ts.isIdentifier(entry.name) && entry.name.text === name,
    );
    const initializer = declaration?.initializer;
    if (!initializer) continue;
    if (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer)) return true;
    if (
      ts.isCallExpression(initializer) &&
      /(?:^|\.)(memo|forwardRef|lazy|createContext)$/.test(initializer.expression.getText())
    )
      return true;
  }
  return false;
}
// Both packages export components with the same name (for example PromptBanner).
const sharedKey = (name, fromPresentation) =>
  fromPresentation ? `shared:presentation:${name}` : `shared:${name}`;
function register(game, name, file) {
  const relative = path.relative(app, file).replaceAll(path.sep, "/");
  const id =
    game === "shared"
      ? sharedKey(name, file.startsWith(presentation))
      : `${game}:${name}:${relative}`;
  const source = path.relative(owner, file).replaceAll(path.sep, "/");
  const existing = entries.get(id);
  if (existing && existing.source !== source) {
    throw new Error(`Ambiguous component ${id} in ${existing.source} and ${source}`);
  }
  entries.set(id, { id, name, game, role: role(name), source });
}
function readExports(file, game) {
  const visitKey = `${game}:${file}`;
  if (visited.has(visitKey)) return;
  visited.add(visitKey);
  const ast = source(file);
  for (const node of ast.statements) {
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const target = relativeModule(file, node.moduleSpecifier.text);
      if (!target) continue;
      if (node.isTypeOnly) continue;
      if (!node.exportClause) {
        readExports(target, game);
        continue;
      }
      if (!ts.isNamedExports(node.exportClause)) continue;
      for (const entry of node.exportClause.elements) {
        const name = entry.name.text;
        if (entry.isTypeOnly) continue;
        const leaf = implementation(target, entry.propertyName?.text ?? name);
        if (!leaf || !componentExport(leaf, entry.propertyName?.text ?? name)) continue;
        register(game, name, leaf);
      }
    }
    const exported = node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;
    const names =
      componentDeclaration(node) && node.name
        ? [node.name.text]
        : ts.isVariableStatement(node)
          ? node.declarationList.declarations
              .filter((d) => ts.isIdentifier(d.name))
              .map((d) => d.name.text)
          : [];
    for (const name of names) {
      if (!componentExport(file, name)) continue;
      register(game, name, file);
    }
  }
}

// Count a direct JSX reference to a named public import, including aliases.
// A re-export, wrapper, or fixture by itself is not evidence of use by a game.
function recordUses(file, game) {
  if (/catalog|fixture|storyboard/i.test(path.basename(file))) return;
  const ast = source(file);
  const imports = new Map();
  for (const node of ast.statements) {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
    if (!/^@tcg\/simulator-(?:ui|presentation)(?:\/|$)/.test(node.moduleSpecifier.text)) continue;
    const bindings = node.importClause?.namedBindings;
    if (node.importClause?.isTypeOnly || !bindings || !ts.isNamedImports(bindings)) continue;
    for (const binding of bindings.elements) {
      if (binding.isTypeOnly) continue;
      const name = binding.propertyName?.text ?? binding.name.text;
      const entry = entries.get(
        sharedKey(name, node.moduleSpecifier.text.startsWith("@tcg/simulator-presentation")),
      );
      if (entry) imports.set(binding.name.text, entry);
    }
  }
  if (!imports.size) return;
  function visit(node) {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const entry = imports.get(node.tagName.getText());
      if (entry) {
        entry.usedBy ??= [];
        if (!entry.usedBy.includes(game)) entry.usedBy.push(game);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
}

readExports(path.join(shared, "index.ts"), "shared");
const manifest = JSON.parse(fs.readFileSync(path.join(presentation, "package.json"), "utf8"));
for (const target of Object.values(manifest.exports)) {
  if (!target.includes("*") && /\.tsx?$/.test(target)) {
    readExports(path.resolve(presentation, target), "shared");
  }
}
const gameNames = fs
  .readdirSync(games, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
for (const game of gameNames) {
  for (const file of walk(path.join(games, game))) {
    if (
      !file.endsWith(".tsx") ||
      /\.test\.|\.(?:stories|story)\.|\/__tests__\/|\/testing\/|\/fixtures\//.test(file)
    )
      continue;
    readExports(file, game);
    recordUses(file, game);
  }
}
const inventory = [...entries.values()].sort(
  (a, b) =>
    a.game.localeCompare(b.game) ||
    a.name.localeCompare(b.name) ||
    a.source.localeCompare(b.source),
);
const { code: json, errors } = await format(output, JSON.stringify(inventory, null, 2));
if (errors.length) throw new Error(`Failed to format component inventory: ${errors.join("\n")}`);
if (process.argv.includes("--check")) {
  if (!fs.existsSync(output) || fs.readFileSync(output, "utf8") !== json) {
    console.error("Component inventory is stale. Run node scripts/catalog-inventory.mjs.");
    process.exitCode = 1;
  }
} else fs.writeFileSync(output, json);
console.log(
  `${inventory.length} exported components/compositions across both shared packages and ${gameNames.length} games.`,
);
