#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const SCRIPT_PATH = fileURLToPath(import.meta.url);
const DEFAULT_ROOT = path.resolve(path.dirname(SCRIPT_PATH), "..");

function cardTestFiles(root) {
  const cardsRoot = path.join(root, "src", "cards");
  const files = [];
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else if (entry.name.endsWith(".test.ts")) files.push(absolute);
    }
  };
  if (existsSync(cardsRoot)) visit(cardsRoot);
  return files.sort((a, b) => String(a).localeCompare(String(b)));
}

function callName(node) {
  if (ts.isIdentifier(node.expression)) return node.expression.text;
  if (ts.isPropertyAccessExpression(node.expression)) return node.expression.name.text;
  return null;
}

// Evidence for review only. A passing test may document an engine defect.
// Keep this independent of both quality errors and manual sign-off.
const limitationTitle =
  /\b(?:pin(?:ned)?|(?:engine|vehicle|defect)[ -]gap|unmigrated|unimplemented|misbehavio[u]?r)\b/i;
const limitationNote =
  /(?:^|\n)\s*(?:\/\/|\/\*+|\*)\s*(?:pin(?:ned)?\s*[:(]|(?:engine|known|current) (?:gap|defect|bug)\b)/i;
const internalError =
  /\b(?:unmigrated|not (?:yet|implemented)|unresolved|unsupported|non-canonical|unhandled|no handler|absent from match program)\b/i;

function testCall(expression) {
  if (ts.isIdentifier(expression)) return expression.text === "it" || expression.text === "test";
  if (ts.isPropertyAccessExpression(expression) || ts.isCallExpression(expression))
    return testCall(expression.expression);
  return false;
}

export function behaviorReviewSignals(source) {
  if (!limitationTitle.test(source) && !limitationNote.test(source) && !internalError.test(source))
    return [];
  const file = ts.createSourceFile(
    "card.test.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const signals = new Set();
  const visit = (node) => {
    if (node.getChildCount(file) === 0 && !signals.has("note")) {
      const comments = [
        ...(ts.getLeadingCommentRanges(source, node.getFullStart()) ?? []),
        ...(ts.getTrailingCommentRanges(source, node.getEnd()) ?? []),
      ];
      if (comments.some(({ pos, end }) => limitationNote.test(source.slice(pos, end))))
        signals.add("note");
    }
    if (ts.isCallExpression(node) && node.arguments.length) {
      const arg = node.arguments[0];
      if (
        testCall(node.expression) &&
        (ts.isStringLiteralLike(arg) || ts.isTemplateExpression(arg)) &&
        limitationTitle.test(arg.getText(file))
      )
        signals.add("title");
      if (
        ["toThrow", "toThrowError"].includes(callName(node)) &&
        (ts.isStringLiteralLike(arg) || ts.isRegularExpressionLiteral(arg)) &&
        internalError.test(arg.getText(file))
      )
        signals.add("expected-error");
    }
    for (const child of node.getChildren(file)) visit(child);
  };
  visit(file);
  return [...signals].sort();
}

// A copied suite can import the right module and still describe another
// card. Flag unambiguous headings for review without treating a heading as
// evidence of gameplay. Ignore titles which name a group or a mechanic.
function cardLabel(label) {
  return label
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function namesAnotherCard(source, unit, known) {
  const file = ts.createSourceFile(
    "card.test.ts",
    source,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TS,
  );
  const statement = file.statements.find(
    (item) =>
      ts.isExpressionStatement(item) &&
      ts.isCallExpression(item.expression) &&
      callName(item.expression) === "describe",
  );
  const label = statement?.expression.arguments[0];
  if (!label || !ts.isStringLiteralLike(label)) return false;
  const title = label.text;
  const name = cardLabel(title.split(/\s*(?:\(|\[| — | - | · |[,:])/)[0]);
  const own = cardLabel(path.basename(unit));
  return !!name && known.has(name) && !cardLabel(title).includes(own) && !own.includes(name);
}

export function cardTestsForReview(packageRoot, units) {
  const sorted = [...units].sort();
  const known = new Set(sorted.map((unit) => cardLabel(path.basename(unit))));
  const rows = [];
  for (const unit of sorted) {
    const test = path.join(packageRoot, "src/cards", unit + ".test.ts");
    if (!existsSync(test)) continue;
    const source = readFileSync(test, "utf8");
    const signals = behaviorReviewSignals(source);
    if (!signals.includes("title") && namesAnotherCard(source, unit, known)) signals.push("title");
    if (signals.length) rows.push({ unit, signals });
  }
  return rows;
}

// Limit this check to actual card/test pairs. Cross-card suites, fixtures
// and helper files have no adjacent definition.
function importedCardBindings(file, cardFile) {
  const names = new Set();
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue;
    const relative = statement.moduleSpecifier.text;
    if (!relative.startsWith(".")) continue;
    const target = path.resolve(path.dirname(file.fileName), relative);
    if (target !== cardFile && target + ".ts" !== cardFile) continue;
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly) continue;
    if (clause.name) names.add(clause.name.text);
    const bindings = clause.namedBindings;
    if (!bindings) continue;
    if (ts.isNamespaceImport(bindings)) names.add(bindings.name.text);
    else for (const item of bindings.elements) if (!item.isTypeOnly) names.add(item.name.text);
  }
  return names;
}

export function auditCardTestSource(source, fileName = "card.test.ts", cardFile) {
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const issues = [];
  const ownerBindings = cardFile ? importedCardBindings(file, path.resolve(cardFile)) : null;
  // Generated tokens can be exercised by their exact public harness ID.
  const token =
    cardFile && path.basename(path.dirname(cardFile)) === "tokens"
      ? path.basename(cardFile, ".ts")
      : null;
  let referencesOwner = false;
  const report = (node, code, message) => {
    const position = file.getLineAndCharacterOfPosition(node.getStart(file));
    issues.push({ code, message, line: position.line + 1, column: position.character + 1 });
  };
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    if (
      ownerBindings &&
      ts.isIdentifier(node) &&
      ownerBindings.has(node.text) &&
      !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) &&
      !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)
    )
      referencesOwner = true;
    if (ts.isCallExpression(node)) {
      const name = callName(node);
      if (token) {
        const arg =
          name === "expectFabToken"
            ? node.arguments[1]
            : name === "toHaveTokenCount" || name === "fabToken"
              ? node.arguments[0]
              : undefined;
        if (arg && ts.isStringLiteralLike(arg) && arg.text === token) referencesOwner = true;
      }
      if (name === "defineFleshAndBloodCard" || name === "trainerId") {
        report(node, "synthetic-card", "card suites must use real authored card modules");
      }
      if (
        name === "stringify" &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.expression.getText(file) === "JSON"
      ) {
        report(node, "serialized-ir", "serialized authored IR is not gameplay coverage");
      }
      if (name === "expect" && node.arguments[0]?.getText(file).includes(".abilities")) {
        report(
          node,
          "ability-shape-assertion",
          "play the card instead of asserting its ability IR",
        );
      }
      if ((name === "it" || name === "test") && ts.isStringLiteralLike(node.arguments[0])) {
        const title = node.arguments[0].text.toLowerCase();
        if (title.includes("fragment pin") || title.includes("model-level pin")) {
          report(node.arguments[0], "pin-test", "a model pin does not prove printed behavior");
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  if (ownerBindings && !referencesOwner) {
    report(
      file,
      "missing-card-reference",
      "Import and use the authored card from " + path.basename(cardFile),
    );
  }
  return issues;
}

export function auditCardTests({ packageRoot = DEFAULT_ROOT } = {}) {
  return cardTestFiles(packageRoot).flatMap((absolute) => {
    const card = path.resolve(absolute.replace(/\.test\.ts$/, ".ts"));
    return auditCardTestSource(
      readFileSync(absolute, "utf8"),
      absolute,
      existsSync(card) ? card : undefined,
    ).map((issue) => ({
      ...issue,
      file: path.relative(packageRoot, absolute).replaceAll(path.sep, "/"),
    }));
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === SCRIPT_PATH) {
  const issues = auditCardTests();
  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(`${issue.file}:${issue.line}:${issue.column} ${issue.code}: ${issue.message}`);
    }
    process.exitCode = 1;
  } else {
    console.log("Card test quality audit passed.");
  }
}
