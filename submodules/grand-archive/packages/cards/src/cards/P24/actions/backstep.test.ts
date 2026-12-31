import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { proveDrawCardResolution } from "../../../testing/draw-card-resolution.ts";
import { describe, it, expect } from "vitest";
import { backstep } from "./backstep.ts";

/** @covers sesw2ugmnm-a2 */
describe("backstep draw", () => {
  proveDrawCardResolution({ card: backstep, destination: "hand", targetOwnChampion: true });
});

/** @covers sesw2ugmnm-a1 */
for (const self of [true, false])
  it(`makes the selected unit distant before drawing one card into hand, friendly=${self}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(backstep, {
      reserve: 3,
      zones: { hand: [backstep], "main-deck": [blitzMage] },
      opponent: { field: [giantTortoise, trainingSword] },
    });
    const hero = p.zone("field")[0]!,
      ally = q.card(giantTortoise),
      top = p.zone("main-deck")[0]!;
    expect(() =>
      p.activate(backstep, {
        reservePayment: pay(2),
        targets: { "target-1": [q.card(trainingSword).objectId] },
      }),
    ).toThrow();
    activateFor(backstep, 2, { targets: { "target-1": [self ? hero.objectId : ally.objectId] } });
    expect(object(top).zone).toBe("main-deck");
    passEffectsStack(game);
    expect(object(top).zone).toBe("hand");
    expect(object(hero).states.has("distant")).toBe(self);
    expect(object(ally).states.has("distant")).toBe(!self);
  });
