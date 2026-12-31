import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { engineeredSlime } from "../../MRC/allies/engineered-slime.ts";
import { describe, it, expect } from "vitest";
import { proveAdditionalSacrifice } from "../../../testing/additional-sacrifice.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { atmosArmorTypeHermes } from "./atmos-armor-type-hermes.ts";

/** @covers dlx7mdk0xh-a1 */
describe("Atmos Armor Type-Hermes — additional Powercell sacrifice", () => {
  proveAdditionalSacrifice(atmosArmorTypeHermes, 3, [powercell], undefined, true);
});

/** @covers dlx7mdk0xh-a3 */
for (const level of [0, 1, 2])
  it(`grants one power to other friendly Automaton allies only at level one, level=${level}`, () => {
    const { p, q, stat, game, pay } = cardScenario(atmosArmorTypeHermes, {
      level,
      reserve: 2,
      zones: { field: [atmosArmorTypeHermes, engineeredSlime, blitzMage], hand: [engineeredSlime] },
      opponent: { field: [engineeredSlime] },
    });
    const bonus = Number(level > 0);
    expect(
      [
        p.card(atmosArmorTypeHermes),
        p.card(engineeredSlime, { zone: "field" }),
        p.card(blitzMage),
        q.card(engineeredSlime),
      ].map((ref) => stat(ref, "power")),
    ).toEqual([2, 2 + bonus, 3, 2]);
    const entering = p.card(engineeredSlime, { zone: "hand" });
    p.activate(entering, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(stat(entering, "power")).toBe(2 + bonus);
  });
