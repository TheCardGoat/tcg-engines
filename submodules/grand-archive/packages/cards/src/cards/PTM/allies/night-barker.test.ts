import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { revokerBell } from "../../PRD/items/revoker-bell.ts";
import { nightBarker } from "./night-barker.ts";
import { it, expect } from "vitest";

/** @covers PiZqM1q9ly-a1 */
for (const interrupt of [true, false])
  it(`returns only from the graveyard, then banishes on a second destruction, interrupt=${interrupt}`, () => {
    const kill = removeAllies();
    const { game, p, q, object } = cardScenario(nightBarker, {
      zones: { field: [nightBarker, revokerBell], hand: [kill, kill] },
    });
    const ally = p.card(nightBarker),
      [first, second] = p.cards(kill);
    p.activate(first!);
    p.pass();
    q.pass();
    expect(object(ally).zone).toBe("graveyard");
    if (interrupt)
      p.activateAbility(revokerBell, "YGNgrHBAh2-a2", {
        targets: { "target-card": [ally.objectId] },
      });
    passEffectsStack(game);
    if (!interrupt) {
      expect(object(ally).zone).toBe("field");
      expect(object(ally).states.has("ephemeral")).toBe(true);
      p.activate(second!);
      passEffectsStack(game);
    }
    expect(object(ally).zone).toBe("banishment");
    expect(game.state.stack).toHaveLength(0);
  });
