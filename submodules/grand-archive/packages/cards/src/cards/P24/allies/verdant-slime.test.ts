import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { tonicOfRemembrance } from "../../MRC/items/tonic-of-remembrance.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { verdantSlime } from "./verdant-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";
import { proveClassTaunt } from "../../../testing/class-taunt.ts";

/** @covers kkbbu08s5r-a1 */
describe("Verdant Slime Pride", () => {
  provePrideAlly({ card: verdantSlime, power: 2, pride: 5 });
});

/** @covers kkbbu08s5r-a2 */
describe("verdantSlime — class Taunt", () => {
  proveClassTaunt(verdantSlime);
});

/** @covers kkbbu08s5r-a3 */
for (const destroy of [true, false])
  it(`only forgoes its two buffs when destroying the zero-memory regalia, destroy=${destroy}`, () => {
    const { game, p, q, object, pay } = cardScenario(verdantSlime, {
      reserve: 2,
      zones: { hand: [verdantSlime] },
      opponent: { field: [trainingSword, tonicOfRemembrance, channelingStone] },
    });
    const sword = q.card(trainingSword),
      slime = p.card(verdantSlime);
    p.activate(slime, { reservePayment: pay(2) });
    passEffectsStack(game);
    announceTrigger(game, destroy ? [sword] : [], [
      [q.card(tonicOfRemembrance)],
      [q.card(channelingStone)],
    ]);
    expect(object(slime).counters.buff ?? 0).toBe(0);
    passEffectsStack(game);
    expect(object(sword).zone).toBe(destroy ? "banishment" : "field");
    expect(object(slime).counters.buff ?? 0).toBe(destroy ? 0 : 2);
  });
