import { describe, expect, it } from "vitest";
import { proveAllyCombatStats } from "../../../testing/ally-combat-stats.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { ordinaryHorse } from "../../AMB/allies/ordinary-horse.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { aeneanReclaim } from "../../PRD/actions/aenean-reclaim.ts";
import { galesMare } from "./gales-mare.ts";
import { reliableCavalier } from "./reliable-cavalier.ts";

/** @covers bXxU1ZzMpR-a1 */
for (const own of [true, false])
  it(`gains three only with a friendly Horse and loses it immediately when that Horse leaves, own=${own}`, () => {
    const { game, p, stat, pay } = cardScenario(reliableCavalier, {
      reserve: 2,
      zones: {
        field: [reliableCavalier, giantTortoise, ...(own ? [galesMare] : [])],
        hand: [reliableCavalier, aeneanReclaim],
      },
      opponent: { field: [galesMare] },
    });
    const actor = p.card(reliableCavalier, { zone: "field" });
    expect(stat(actor, "power")).toBe(own ? 4 : 1);
    p.activate(aeneanReclaim, {
      targets: { "target-1": [p.card(own ? galesMare : giantTortoise).objectId] },
      reservePayment: pay(2),
    });
    passEffectsStack(game);
    expect(stat(actor, "power")).toBe(1);
  });

describe("Reliable Cavalier needs a Horse ally in play and gets only one bonus", () => {
  for (const count of [0, 1, 2])
    proveAllyCombatStats({
      card: reliableCavalier,
      power: count ? 4 : 1,
      life: 3,
      allies: [woodlandSquirrels, ...Array.from({ length: count }, () => ordinaryHorse)],
      graveyard: [ordinaryHorse],
    });
});
