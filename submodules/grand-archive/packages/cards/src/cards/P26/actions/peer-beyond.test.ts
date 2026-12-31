import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { cheshireCatImpishGrin } from "../allies/cheshire-cat-impish-grin.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { peerBeyond } from "./peer-beyond.ts";
import { proveEphemerateCard } from "../../../testing/ephemerate-card.ts";

/** @covers 54ebGqHpLO-a2 */
describe("peerBeyond — Ephemerate", () => {
  proveEphemerateCard({ card: peerBeyond, ephemerateCost: 1, target: "unit" });
});

/** @covers 54ebGqHpLO-a1 */
for (const champion of [true, false])
  it(`enables only the chosen unit to attack a unit with Stealth for one turn, champion=${champion}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(peerBeyond, {
      reserve: 2,
      zones: { field: [trainingSword, giantTortoise], hand: [peerBeyond], "main-deck": copies(6) },
      opponent: { field: [cheshireCatImpishGrin], "main-deck": copies(5) },
    });
    const hero = p.zone("field")[0]!,
      ally = p.card(giantTortoise),
      attacker = champion ? hero : ally,
      hidden = q.card(cheshireCatImpishGrin);
    const attack = (source = attacker) =>
      p.declareAttack(
        source,
        hidden,
        source === hero ? { weaponIds: [p.card(trainingSword).objectId] } : {},
      );
    const sight = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(attacker)).some(
        (k) => k.name === "true-sight",
      );
    expect(() => attack()).toThrow();
    expect(() =>
      p.activate(peerBeyond, {
        targets: { "target-1": [p.card(trainingSword).objectId] },
        reservePayment: pay(1),
      }),
    ).toThrow();
    activateFor(peerBeyond, 1, { targets: { "target-1": [attacker.objectId] } });
    passEffectsStack(game);
    expect(sight()).toBe(true);
    expect(() => attack(champion ? ally : hero)).toThrow();
    attack();
    game.resolveCombatWithoutRetaliation();
    expect(object(attacker).states.has("rested")).toBe(true);
    expect(game.markedDamage(hidden.objectId)).toBe(1);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(sight()).toBe(false);
    expect(() => attack()).toThrow();
  });
