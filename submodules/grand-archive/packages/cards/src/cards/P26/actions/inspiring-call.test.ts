import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { inspiringCall } from "./inspiring-call.ts";

/** @covers k71PE3clOI-a1 */
/** @covers k71PE3clOI-a2 */
for (const prior of ["champion", "ally", "none"])
  it(`checks for a champion attack, boosts only friendly allies and draws to memory, attack=${prior}`, () => {
    const { game, p, q, activateFor, object, stat } = cardScenario(inspiringCall, {
      reserve: 4,
      zones: {
        field: [trainingSword, giantTortoise],
        hand: [inspiringCall],
        "main-deck": [blitzMage],
      },
      opponent: { field: [giantTortoise], "main-deck": copies(2) },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(giantTortoise),
      enemy = q.card(giantTortoise),
      draw = p.zone("main-deck")[0]!;
    if (prior !== "none") {
      p.declareAttack(
        prior === "champion" ? hero : ally,
        q.zone("field")[0]!,
        prior === "champion" ? { weaponIds: [p.card(trainingSword).objectId] } : {},
      );
      game.resolveCombatWithoutRetaliation();
    }
    activateFor(inspiringCall, prior === "champion" ? 1 : 3);
    passEffectsStack(game);
    expect(stat(ally, "power")).toBe(2);
    expect(stat(enemy, "power")).toBe(1);
    expect(object(draw).zone).toBe("memory");
    advanceToMain(game, q.id);
    expect(stat(ally, "power")).toBe(1);
  });

for (const mode of ["none", "champion", "ally", "previous turn"]) {
  it(`only a champion attack this turn discounts Inspiring Call (attack=${mode})`, () => {
    const champion = createClassBonusTestChampion(inspiringCall, true, "activation-discount");
    const deck = Array.from({ length: 6 }, () => woodlandSquirrels);
    let game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          field: [trainingSword, giantTortoise, woodlandSquirrels],
          hand: [inspiringCall, ...deck],
          "main-deck": deck,
        },
      },
      playerTwo: { champion, zones: { field: [giantTortoise], "main-deck": deck } },
    });
    let p = game.player("player-one");
    const q = game.player("player-two"),
      target = q.card(champion),
      attacker = p.card(woodlandSquirrels, { zone: "field" });
    if (mode !== "none") {
      if (mode === "ally") p.declareAttack(p.card(giantTortoise), target);
      else
        p.declareAttack(p.card(champion), target, { weaponIds: [p.card(trainingSword).objectId] });
      game.resolveCombatWithoutRetaliation();
      if (mode === "previous turn") advanceToMain(game, p.id, game.state.turn.number);
    }
    const due = mode === "champion" ? 1 : 3,
      current = game.markedDamage(target.objectId);
    const costs = p.cards(woodlandSquirrels, { zone: "hand" });
    const activate = (n: number) =>
      p.activate(inspiringCall, {
        reservePayment: costs.slice(0, n).map((c) => ({ kind: "card", cardId: c.objectId })),
      });
    const before = game.state;
    for (const n of [due - 1, due + 1]) expect(() => activate(n)).toThrow();
    expect(game.state).toEqual(before);
    const top = p.zone("main-deck")[0]!,
      memory = p.zone("memory");
    activate(due);
    expect(p.zone("memory")).toEqual([...memory, ...costs.slice(0, due)]);
    game = restoreImbuedEntry(game);
    p = game.player("player-one");
    passEffectsStack(game);
    expect(p.zone("memory")).toEqual([...memory, ...costs.slice(0, due), top]);
    p.declareAttack(attacker, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(current + 2);
    advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(attacker, target);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(target.objectId)).toBe(current + 3);
  });
}
