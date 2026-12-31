import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { silvershine } from "../../ALC/tokens/silvershine.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { foretoldBloom } from "./foretold-bloom.ts";
import { it, expect } from "vitest";

/** @covers lnhzj43qiw-a1 */
for (const expired of [true, false])
  it(`grants Glimpse to each sacrificed Herb this turn, expired=${expired}`, () => {
    const { game, p, pay } = cardScenario(foretoldBloom, {
      reserve: 2,
      zones: {
        hand: [foretoldBloom],
        field: [manaroot, silvershine, speedPotion],
        "main-deck": copies(6),
      },
      opponent: { "main-deck": copies(6) },
    });
    p.activate(foretoldBloom, { reservePayment: pay(2) });
    passEffectsStack(game);
    if (expired) advanceToMain(game, p.id, game.state.turn.number);
    for (const [ingredient, id] of [
      [manaroot, "5joh300z2s-a1"],
      [silvershine, "bd7ozuj68m-a1"],
      [speedPotion, "0Z1r8GC8a8-a3"],
    ] as const) {
      const deck = p.zone("main-deck");
      p.activateAbility(ingredient, id);
      passEffectsStack(game);
      const expected = expired || ingredient === speedPotion ? deck : reorderGlimpse(game, p.id, 2);
      expect(game.state.decision).toBeNull();
      expect(p.zone("main-deck")).toEqual(expected);
    }
  });
