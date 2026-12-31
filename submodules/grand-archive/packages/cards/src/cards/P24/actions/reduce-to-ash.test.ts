import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { beseechedFatestone } from "../../HVN/items/beseeched-fatestone.ts";
import { draughtOfStamina } from "../../PRD/items/draught-of-stamina.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { reduceToAsh } from "./reduce-to-ash.ts";
import { it, expect } from "vitest";

/** @covers sbalegbscx-a1 */
for (const weapon of [true, false])
  it(`accepts a memory-zero weapon and a reserve-four item but rejects both above their limit, weapon=${weapon}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(reduceToAsh, {
      reserve: 4,
      zones: { hand: [reduceToAsh], field: [trainingSword] },
      opponent: { field: [draughtOfStamina, beseechedFatestone, channelingStone, blitzMage] },
    });
    const sword = p.card(trainingSword),
      item = q.card(draughtOfStamina);
    const target = weapon ? sword : item;
    const options = (card: typeof target) => ({ targets: { "target-1": [card.objectId] } });
    const before = game.state;
    for (const bad of [q.card(blitzMage), q.card(beseechedFatestone), q.card(channelingStone)])
      expect(() => p.activate(reduceToAsh, { ...options(bad), reservePayment: pay(3) })).toThrow();
    expect(game.state).toEqual(before);
    activateFor(reduceToAsh, 3, options(target));
    expect(object(target).zone).toBe("field");
    passEffectsStack(game);
    expect(object(item).zone).toBe(weapon ? "field" : "graveyard");
    expect(object(sword).zone).toBe(weapon ? "banishment" : "field");
  });
