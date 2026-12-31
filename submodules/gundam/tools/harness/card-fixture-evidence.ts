import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import ts from "typescript";

const PUBLIC_PLAYER_MOVE_METHODS = new Set([
  "chooseFirstPlayer",
  "alterHand",
  "deployUnit",
  "deployBase",
  "activateBaseAbility",
  "assignPilot",
  "playCommand",
  "playCommandAsPilot",
  "activateAbility",
  "enterBattle",
  "declareBlock",
  "useSupport",
  "resolveEffect",
  "discardToHandLimit",
  "passPhase",
  "passBlock",
  "passBattleAction",
  "passActionStep",
  "passTurn",
  "concede",
  "resolveTargets",
  "acceptOptional",
  "declineOptional",
]);
const forbiddenPatterns: [RegExp, string][] = [
  [/\b[\w$]+\.(?:getG|getState|getRuntime)\s*\(/, "reads raw engine state/runtime"],
  [/\b[\w$]+\.runtime\b/, "reads the raw runtime"],
  [
    /\b(?:runTestMutation|executeCardEffect|enqueueOwnCardTriggers)\s*\(/,
    "injects or executes effects outside a player move",
  ],
  [
    /\b[\w$]+\.(?:fireShieldBurst|resolveCombat|endTurn|destroyUnit|tickFlow)\s*\(/,
    "uses a test-only gameplay shortcut",
  ],
  [
    /\b[\w$]+\.(?:setPhase|setStep|setTurn|setActivePlayer)\s*\(/,
    "mutates turn state instead of using a player move",
  ],
  [/\bctx\.zones\.private\b|\bcontinuousEffects\b/, "asserts internal state storage"],
  [
    /\b(?:getEffectiveStats|listLegalAttackTargets)\s*\(/,
    "bypasses the player-facing board or move query",
  ],
  [
    /\b(?:findStatModifier|countStatModifiers|hasKeywordGrant|hasContinuousRestriction|hasPreventDamage|hasPreventDamageToZone|hasForceAttackTarget|hasGrantAttackTargetOption|getContinuousEffects|getDamageCounter|markAsLinkUnit|seedShieldsFromDeck|giveShield|seedBaseAsShield)\s*\(/,
    "uses a raw-state assertion or fixture mutation helper",
  ],
  [/\b[\w$]+\.markAsToken\s*\(/, "mutates token state after fixture creation"],
  [/while\s*\([^;\n]*(?:pendingChoice|getPendingChoice)/, "blindly drains player choices"],
  [
    /if\s*\([^)]*(?:choice|prompt|pendingChoice|\.kind)[^)]*\)\s*(?:\{\s*)?return\b/,
    "conditionally skips the rest of a player-choice test",
  ],
  [/\.toHaveProperty\s*\(/, "asserts object shape instead of behavior"],
  [
    /getCardsInZone\(\s*["'](?:deck|resourceDeck)["']\s*\)\s*(?:\[|\.at\s*\()/,
    "reads a hidden deck card by position instead of using a visible reveal prompt",
  ],
  [
    /\b(?:const|let)\s+(?:\[[^\]]*\]|[A-Za-z_$][\w$]*)\s*=\s*[^;\n]*getCardsInZone\(\s*["'](?:deck|resourceDeck)["']\s*\)(?!\s*\.length)/,
    "captures hidden deck identities or order instead of using a visible reveal prompt",
  ],
  [
    /getCardsInZone\(\s*["'](?:deck|resourceDeck)["']\s*\)\s*\)\s*(?:\.not)?\.(?:toEqual|toContain)\s*\(/,
    "asserts hidden deck identities or order instead of a visible deck count",
  ],
  [
    /getCardsInZone\(\s*["']shieldArea["']\s*\)\s*\)\s*(?:\.not)?\.(?:toEqual|toContain)\s*\(/,
    "asserts face-down Shield identities instead of a visible Shield count or revealed outcome",
  ],

  [
    /getCardsInZone\(\s*["']shieldArea["']\s*\)\s*(?:\[|\.at\s*\(|\.find\s*\()/,
    "reads a face-down Shield identity by position",
  ],
  [
    /\b(?:const|let)\s+(?:\[[^\]]*\]|[A-Za-z_$][\w$]*)\s*=\s*[^;\n]*getCardsInZone\(\s*["']shieldArea["']\s*\)/,
    "captures face-down Shield identities before a player-visible reveal",
  ],
  [
    /getCardZone\([^\n)]*\)\s*\)\.toBe\([^\n]*(?:shieldArea|shield:)/,
    "asserts a known face-down Shield identity before a legal reveal",
  ],
];

const helpersDir = resolve(import.meta.dirname, "../../packages/cards/src/test-helpers");
const helperSources = new Map<string, ts.SourceFile>();
type Scope = ts.SourceFile | ts.Block | ts.ModuleBlock;
type Functions = Map<string, ts.Node>;
const bindings = new WeakMap<Scope, Functions>();

function namedBodies(scope: Scope): Functions {
  const seen = bindings.get(scope);
  if (seen) return seen;
  const bodies: Functions = new Map();
  bindings.set(scope, bodies);
  for (const statement of scope.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name && statement.body)
      bodies.set(statement.name.text, statement.body);
    if (ts.isVariableStatement(statement)) {
      for (const decl of statement.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name) &&
          decl.initializer &&
          (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))
        )
          bodies.set(decl.name.text, decl.initializer.body);
      }
    }
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue;
    const imports = statement.importClause?.namedBindings;
    if (!imports || !ts.isNamedImports(imports)) continue;
    const spec = statement.moduleSpecifier.text;
    if (!spec.startsWith(".")) continue;
    const path = resolve(
      dirname(scope.getSourceFile().fileName),
      spec.endsWith(".ts") ? spec : spec + ".ts",
    );
    if (dirname(path) !== helpersDir) continue;
    let helper = helperSources.get(path);
    if (!helper) {
      helper = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
      helperSources.set(path, helper);
    }
    for (const entry of imports.elements) {
      if (entry.isTypeOnly) continue;
      const body = namedBodies(helper).get((entry.propertyName ?? entry.name).text);
      if (body) bodies.set(entry.name.text, body);
    }
  }
  return bodies;
}

function calledHelper(id: ts.Identifier) {
  for (let scope: ts.Node | undefined = id.parent; scope; scope = scope.parent) {
    if (ts.isSourceFile(scope) || ts.isBlock(scope) || ts.isModuleBlock(scope)) {
      const body = namedBodies(scope).get(id.text);
      if (body) return body;
    }
  }
  return undefined;
}

function testRegistration(expr: ts.Expression) {
  if (
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    (expr.expression.name.text === "each" || expr.expression.name.text === "for")
  )
    expr = expr.expression.expression;
  return ts.isIdentifier(expr) && (expr.text === "it" || expr.text === "test");
}

function isBattleHelper(id: ts.Identifier) {
  // This public engine helper calls enterBattle and all three pass moves.
  return (
    id.text === "resolveBattle" &&
    id.getSourceFile().statements.some((statement) => {
      if (
        !ts.isImportDeclaration(statement) ||
        !ts.isStringLiteral(statement.moduleSpecifier) ||
        statement.moduleSpecifier.text !== "@tcg/gundam-engine"
      )
        return false;
      const imports = statement.importClause?.namedBindings;
      return (
        imports &&
        ts.isNamedImports(imports) &&
        imports.elements.some((entry) => entry.name.text === id.text && !entry.propertyName)
      );
    })
  );
}

type Evidence = { title: string; hasFixture: boolean; hasPlayerMove: boolean };

/** Inspect each registered case, including it.each and test factories.
 * Only follow called functions from this file and the card helper directory.
 * Importing a good helper cannot certify an unrelated test. */
export function cardFixtureEvidence(path: string, content: string) {
  const file = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const tests: Evidence[] = [];
  const sources = new Set([content]);
  function walk(node: ts.Node, proof: Evidence | undefined, seen: Set<ts.Node>) {
    if (ts.isFunctionDeclaration(node)) return;
    if (
      (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
      ts.isVariableDeclaration(node.parent)
    )
      return;
    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      if (testRegistration(expr)) {
        const callback = node.arguments[1];
        const test = {
          title: node.arguments[0]?.getText() ?? "unknown test",
          hasFixture: false,
          hasPlayerMove: false,
        };
        tests.push(test);
        if (callback) {
          const body = ts.isIdentifier(callback) ? calledHelper(callback) : callback;
          if (body) walk(body, test, new Set());
        }
        return;
      }
      if (ts.isIdentifier(expr)) {
        const body = calledHelper(expr);
        if (body && !seen.has(body)) {
          seen.add(body);
          if (body.getSourceFile() !== file) sources.add(body.getText());
          walk(body, proof, seen);
        } else if (!body && proof && isBattleHelper(expr)) proof.hasPlayerMove = true;
      }
      if (proof && ts.isPropertyAccessExpression(expr)) {
        const name = expr.name.text;
        if (
          name === "create" &&
          ts.isIdentifier(expr.expression) &&
          expr.expression.text === "GundamTestEngine"
        )
          proof.hasFixture = true;
        if (PUBLIC_PLAYER_MOVE_METHODS.has(name)) proof.hasPlayerMove = true;
        if (
          name === "into" &&
          ts.isCallExpression(expr.expression) &&
          ts.isPropertyAccessExpression(expr.expression.expression) &&
          expr.expression.expression.name.text === "attack" &&
          ts.isPropertyAccessExpression(expr.expression.expression.expression) &&
          expr.expression.expression.expression.name.text === "must"
        )
          proof.hasPlayerMove = true;
      }
    }
    ts.forEachChild(node, (child) => walk(child, proof, seen));
  }
  walk(file, undefined, new Set());
  const text = [...sources].join("\n");
  const shortcuts = forbiddenPatterns
    .filter(([pattern]) => pattern.test(text))
    .map(([, reason]) => reason);
  const structural = /\b[A-Za-z_$][\w$]*\.(?:effects|keywordEffects)(?:(?:\?|!)\.)?/.test(text);
  const skipped = /\b(?:it|test|describe)\.(?:skip|todo|only)\b/.test(text);
  const publicActions =
    tests.length > 0 &&
    tests.every((test) => test.hasFixture && test.hasPlayerMove) &&
    !shortcuts.length &&
    !structural &&
    !skipped;
  return { tests, shortcuts, structural, skipped, publicActions };
}
