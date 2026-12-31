import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { spiritedNeophyte } from "./spirited-neophyte.ts";
import { it, expect } from "vitest";

/** @covers ekplmih8ra-a1 */
for (const direction of ["north", "east", "south", "west"] as const)
  it(`empowers on attacking only with the North current, direction=${direction}`, () => {
    const { game, p, q } = currentsCardFixture("p1", { field: [spiritedNeophyte] });
    if (direction !== "north") {
      chooseCurrents(game, "p1", direction);
      passEffectsStack(game);
    }
    const attacker = p.card(spiritedNeophyte);
    p.declareAttack(attacker, q.zone("field")[0]!);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.empower ?? 0).toBe(direction === "north" ? 2 : 0);
    game.resolveCombatWithoutRetaliation();
  });
