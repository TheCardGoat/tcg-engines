import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { aeneanSwellingTides } from "../../PRD/actions/aenean-swelling-tides.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { transfusiveAura } from "./transfusive-aura.ts";

/** @covers 7qWYuRNoYI-a1 */
describe("Transfusive Aura — entry draw", () => {
  proveOnEnterDraw({
    card: transfusiveAura,
    abilityId: "7qWYuRNoYI-a1",
    cost: { kind: "reserve", amount: 2 },
    destination: "memory",
  });
});

/** @covers 7qWYuRNoYI-a2 */
for (const damage of [19, 20, 21, 28])
  it(`rechecks the 20 damage threshold for each recovery, damage=${damage}`, () => {
    const { game, p, object, pay } = damageScenario(transfusiveAura, damage, {
      reserve: 4,
      zones: { field: [transfusiveAura], hand: copies(2, aeneanSwellingTides) },
    });
    const hero = p.zone("field")[0]!;
    let remaining = damage;
    for (const spell of p.cards(aeneanSwellingTides)) {
      p.activate(spell, { reservePayment: pay(2) });
      passEffectsStack(game);
      remaining -= remaining >= 20 ? 5 : 3;
      expect(object(hero).damage).toBe(remaining);
    }
  });
