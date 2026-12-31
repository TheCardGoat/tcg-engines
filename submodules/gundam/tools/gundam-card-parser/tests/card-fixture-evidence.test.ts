import { resolve } from "node:path";
import { expect, test } from "vite-plus/test";
import { cardFixtureEvidence } from "../../harness/card-fixture-evidence.ts";
import { setupReminder, parseEffect } from "../scripts/parseEffect.ts";

function evidence(body: string) {
  return cardFixtureEvidence(
    resolve(import.meta.dirname, "../../../packages/cards/src/cards/st11/unit/example.test.ts"),
    body,
  );
}

test("follows called helpers and parameterized cases but checks each test separately", () => {
  const content = `function setup(){return GundamTestEngine.create().asPlayer(PLAYER_ONE)}
 it.each([1,2])("case %s", ()=>{setup().must.attack(unit).into("direct")});`;
  expect(evidence(content).publicActions).toBe(true);
  const report = evidence(
    content + 'test.each([1])("passive",()=>{expect(setup().getBoardView()).toBeTruthy()})',
  );
  expect(report.tests).toHaveLength(2);
  expect(report.tests[1]).toMatchObject({ hasFixture: true, hasPlayerMove: false });
  expect(report.publicActions).toBe(false);
});

test("resolves card helper factories by import and call, not by their name", () => {
  const helpers = `import {describePlayLimits as gates} from "../../../test-helpers/printed-play-test-helpers.ts";`;
  expect(evidence(helpers + "gates(card,4,3);").publicActions).toBe(true);
  expect(evidence(helpers).tests).toHaveLength(0);
  expect(evidence('it("missing",()=>expectBlockerAbility(unit))').publicActions).toBe(false);
  expect(
    evidence(helpers + 'gates(card,4,3);it("weak",()=>expect(true).toBeTruthy())').publicActions,
  ).toBe(false);
});

test.each([
  "game.endTurn()",
  "game.getG()",
  "game.runtime.getState()",
  "p.getCardsInZone('deck')[0]",
  "const ids=p.getCardsInZone('shieldArea')",
  "expect(unit.effects).toEqual([])",
])("rejects a shortcut after a real move (%s)", (shortcut) => {
  expect(
    evidence(
      `it("weak",()=>{const game=GundamTestEngine.create();const p=game.asPlayer(PLAYER_ONE);p.deployUnit(unit);${shortcut}})`,
    ).publicActions,
  ).toBe(false);
});

test("recognizes only equivalent setup reminders, including old and new EXR printings", () => {
  const legacyResource = "(Rest a Resource when paying a cost.)<br>";
  expect(setupReminder(legacyResource, "resource")).toBe("resource");
  expect(parseEffect(legacyResource, "resource")).toEqual([]);
  expect(setupReminder(legacyResource + "【Deploy】Draw 1.", "resource")).toBeUndefined();
  for (const word of ["remove", "exile"]) {
    const text = `(At the start of the game, the second-turn player places 1 active EX Resource into their resource area.)\n(Rest an EX Resource then ${word} it from the game when paying a cost.)`;
    expect(setupReminder(text, "resource")).toBe("exResource");
    expect(parseEffect(text, "resource")).toEqual([]);
    expect(setupReminder(text, "unit")).toBeUndefined();
    expect(setupReminder(text + " 【Deploy】Draw 1.", "resource")).toBeUndefined();
  }
  for (const place of ["into your shield area", "as your shield area's base"]) {
    expect(
      setupReminder(`(At the start of the game, place 1 active EX Base ${place}.)`, "base"),
    ).toBe("exBase");
  }
});
