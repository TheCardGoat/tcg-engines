import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { productionCrawldroid } from "../../PRD/allies/production-crawldroid.ts";
import { describe, it, expect } from "vitest";
import { siroccoOperative } from "./sirocco-operative.ts";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";

/** @covers t7ru41pzgg-a1 */
describe("siroccoOperative — Class Bonus entry draw", () => {
  proveOnEnterDraw({
    card: siroccoOperative,
    abilityId: "t7ru41pzgg-a1",
    cost: { kind: "reserve", amount: 3 },
    destination: "memory",
    classBonus: true,
  });
});

/** @covers t7ru41pzgg-a2 */
for (const another of [true, false])
  it(`checks for another friendly Automaton ally, other present=${another}`, () => {
    const { p, game, object, activateFor } = cardScenario(siroccoOperative, {
      matching: false,
      reserve: 4,
      zones: { field: [another ? productionCrawldroid : giantTortoise], hand: [siroccoOperative] },
      opponent: { field: [productionCrawldroid] },
    });
    activateFor(siroccoOperative, 3);
    passEffectsStack(game);
    expect(object(p.zone("field")[0]!).counters.preparation ?? 0).toBe(another ? 1 : 0);
  });
