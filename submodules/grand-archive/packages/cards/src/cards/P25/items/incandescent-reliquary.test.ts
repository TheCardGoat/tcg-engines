import { advanceToPhase } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { describe, it, expect } from "vitest";
import { incandescentReliquary } from "./incandescent-reliquary.ts";
import { proveClassBonusMaterializationDiscount } from "../../../testing/class-bonus-materialization-discount.ts";

/** @covers wsycqp2l90-a1 */
describe("incandescentReliquary — Class Bonus materialization discount", () => {
  proveClassBonusMaterializationDiscount(incandescentReliquary, false);
});

/** @covers wsycqp2l90-a2 */
for (const opponent of [0, 1, 2])
  it(`checks the least influence across all players at recollection, last player=${opponent}`, () => {
    const { game, p, r, pass, object } = pantheon(incandescentReliquary, {
      zones: { field: [incandescentReliquary], hand: copies(1), memory: copies(1) },
      second: { hand: copies(5) },
      third: { hand: copies(opponent) },
    });
    const top = p.zone("main-deck")[0]!;
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    expect(r.zone("hand").length + r.zone("memory").length).toBe(opponent + 1);
    pass();
    expect(object(top).zone).toBe(opponent + 1 >= 2 ? "hand" : "main-deck");
  });
