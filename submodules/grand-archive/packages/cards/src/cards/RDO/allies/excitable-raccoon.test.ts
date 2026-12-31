import { advanceToMain } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { excitableRaccoon } from "./excitable-raccoon.ts";
import { it, expect } from "vitest";

/** @covers iM3IywF99T-a1 */
for (const empty of [true, false])
  it(`gets power and wakes at end only with an empty opposing graveyard, empty=${empty}`, () => {
    const { game, p, q, other, stat, object } = pantheon(excitableRaccoon, {
      zones: { field: [excitableRaccoon] },
      second: { graveyard: copies(1) },
      third: { graveyard: copies(empty ? 0 : 1) },
    });
    const raccoon = p.card(excitableRaccoon);
    expect(stat(raccoon, "power")).toBe(empty ? 2 : 1);
    p.declareAttack(raccoon, q.card(other));
    game.resolveCombatWithoutRetaliation();
    expect(object(raccoon).states.has("rested")).toBe(true);
    advanceToMain(game, q.id);
    expect(object(raccoon).states.has("rested")).toBe(!empty);
  });
