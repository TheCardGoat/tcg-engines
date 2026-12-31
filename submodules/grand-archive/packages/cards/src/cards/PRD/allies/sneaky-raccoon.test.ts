import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { sneakyRaccoon } from "./sneaky-raccoon.ts";
import { it, expect } from "vitest";

/** @covers jH6F9XYrL5-a1 */
for (const empty of [true, false])
  it(`prevents a normal attack when any opposing graveyard is empty, empty=${empty}`, () => {
    const { game, p, q, hero } = pantheon(sneakyRaccoon, {
      firstPlayer: "playerTwo",
      zones: { field: [sneakyRaccoon] },
      second: { field: [giantTortoise], graveyard: copies(1) },
      third: { graveyard: copies(empty ? 0 : 1) },
    });
    const attacker = q.card(giantTortoise),
      raccoon = p.card(sneakyRaccoon);
    if (empty) expect(() => q.declareAttack(attacker, raccoon)).toThrow();
    q.declareAttack(attacker, empty ? hero : raccoon);
    expect(game.state.combat?.targetIds).toEqual([(empty ? hero : raccoon).objectId]);
    game.resolveCombatWithoutRetaliation();
  });
