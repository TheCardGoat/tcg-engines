import assert from "node:assert/strict";
import test from "node:test";

import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  auditCardTests,
  auditCardTestSource,
  behaviorReviewSignals,
  cardTestsForReview,
} from "./audit-card-test-quality.mjs";

test("rejects synthetic cards, serialized IR, and direct ability assertions", () => {
  const issues = auditCardTestSource(`
    const fake = defineFleshAndBloodCard({ id: trainerId("fake") });
    expect(JSON.stringify(fake)).toContain("power");
    expect(realCard.abilities?.[0]).toMatchObject({ kind: "static" });
  `);
  assert.deepEqual(
    new Set(issues.map((issue) => issue.code)),
    new Set(["synthetic-card", "serialized-ir", "ability-shape-assertion"]),
  );
});

test("accepts public gameplay assertions", () => {
  assert.deepEqual(
    auditCardTestSource(`
      Bravo.must.playAttack(snatchRed);
      expectCombat(game).toHaveAttackPower(4);
      expectFabCard(Bravo, snatchRed).toBeIn("combatChain");
    `),
    [],
  );
});

test("separates known failures and pinned behavior from record checks", () => {
  const cases = [
    ['it("happy+pin: first damage never fires", () => {})', ["title"]],
    ['test.each([1])("engine gap: misbehavior", () => {})', ["title"]],
    ["it(`boundary (defect pin): lone aura relocates`, () => {})", ["title"]],
    ["expect(() => play()).toThrow(/unmigrated effect-cost/)", ["expected-error"]],
    [
      "expect(() => play()).toThrow(/agility-and-a-might.*absent from match program/)",
      ["expected-error"],
    ],
    [
      'expect(() => play()).toThrow("banish until-duration return window is not yet reduced")',
      ["expected-error"],
    ],
    ["// PIN: steam was not removed\nexpectCombat(game).toBeOpen()", ["note"]],
    ["/** Engine gap: a counter is not removed. */", ["note"]],
    ['it("check", () => { ok();\n // Pin: the feature is missing\n});', ["note"]],
    ["ok(); // Pin: behavior is wrong", ["note"]],
    [
      '// pin: known issue\n it("pin: defect", () => expect(play).toThrow(/object target is unresolved/))',
      ["expected-error", "note", "title"],
    ],
  ];
  for (const [source, expected] of cases) assert.deepEqual(behaviorReviewSignals(source), expected);
});

test("does not flag normal decisions, literal comments, legal rejections or timing boundaries", () => {
  for (const source of [
    'it("the first end phase has not yet removed the last counter", () => {})',
    'it("spinning attack", () => expect(play).toThrow(/not enough resources/))',
    'const note = "// pin: not a real comment"',
    "expect(() => action()).toThrow()",
    'it("go again on boost", () => expectCombat(game).toBeClosed())',
  ])
    assert.deepEqual(behaviorReviewSignals(source), []);
});

test("a paired test must use the runtime binding of its own card", () => {
  const issues = (source) =>
    auditCardTestSource(source, "actions/invoke-cromai.test.ts", "actions/invoke-cromai.ts").map(
      (i) => i.code,
    );
  for (const source of [
    'import { invokeOuvia } from "./invoke-ouvia.ts"; hero.play(invokeOuvia);',
    'import "./invoke-cromai.ts"; hero.play(other);',
    'import type { card } from "./invoke-cromai.ts"; type T = typeof card;',
    'import { type card } from "./invoke-cromai.ts"; hero.play(other);',
    'import { card } from "./invoke-cromai.ts"; type T = typeof card;',
    'import { card } from "./invoke-cromai.ts"; hero.play(other.card);',
    'import { card } from "./invoke-cromai.ts"; hero.play({card: other});',
    'import { card } from "./invoke-cromai.ts"; // hero.play(card)',
    'expectFabToken(game, "invoke-cromai").toHaveCount(1);',
  ])
    assert.deepEqual(issues(source), ["missing-card-reference"], source);
  for (const source of [
    'import { invokeCromai as card } from "./invoke-cromai.ts"; hero.play(card);',
    'import * as dragon from "./invoke-cromai"; hero.play(dragon.invokeCromai);',
    'import card from "./invoke-cromai.ts"; hero.play(card);',
  ])
    assert.deepEqual(issues(source), [], source);
});

test("only token pairs can use their exact public token ID", () => {
  const issues = (source) =>
    auditCardTestSource(source, "tokens/ash.test.ts", "tokens/ash.ts").map((i) => i.code);
  for (const source of [
    'hero.play(fabToken("ash"));',
    'expectFabToken(game, "ash").toHaveCount(1);',
    'expectFabPlayer(hero).toHaveTokenCount("ash", 1);',
  ])
    assert.deepEqual(issues(source), [], source);
  for (const source of [
    'fabToken("zen-state")',
    'expect("ash").toBe("ash")',
    'expectFabToken("ash", "fealty")',
  ])
    assert.deepEqual(issues(source), ["missing-card-reference"]);
});

test("copied labels call for review even if the correct card was used", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "fab-pair-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const actions = path.join(root, "src/cards/actions");
  mkdirSync(actions, { recursive: true });
  const units = ["actions/invoke-ouvia", "actions/invoke-cromai", "actions/dragons"];
  const run = (label) => {
    writeFileSync(
      path.join(actions, "invoke-cromai.test.ts"),
      'import { card } from "./invoke-cromai.ts";\ndescribe("' +
        label +
        '", () => hero.play(card));',
    );
    return cardTestsForReview(root, units);
  };
  writeFileSync(path.join(actions, "dragons.test.ts"), 'describe("Dragons", () => {});');
  writeFileSync(path.join(actions, "invoke-cromai.ts"), "export const card = {};");
  assert.deepEqual(run("Invoke Ouvia (UPR014) AAA"), [
    { unit: "actions/invoke-cromai", signals: ["title"] },
  ]);
  assert.deepEqual(auditCardTests({ packageRoot: root }), []);
  assert.deepEqual(run("Invoke Cromai"), []);
  assert.deepEqual(run("material timing"), []);
  assert.deepEqual(run("Invoke Ouvia — with Invoke Cromai"), []);
  writeFileSync(
    path.join(actions, "invoke-cromai.test.ts"),
    'describe("Invoke Cromai", () => hero.play(other));',
  );
  assert.deepEqual(
    auditCardTests({ packageRoot: root }).map((row) => row.code),
    ["missing-card-reference"],
  );
});
