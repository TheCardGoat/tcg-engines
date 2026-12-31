import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { mechanicalHare } from "../allies/mechanical-hare.ts";
import { mercurialHeart } from "./mercurial-heart.ts";
import { it, expect } from "vitest";

/** @covers 7ddcgw05qz-a2 */
for (const eligible of [true, false])
  it(`buffs a controlled Automaton ally on entry, eligible=${eligible}`, () => {
    const { p, q, game, object } = cardScenario(mercurialHeart, {
      phase: "materialize",
      zones: {
        field: [giantTortoise, ...(eligible ? [mechanicalHare] : [])],
        "material-deck": [mercurialHeart],
      },
      opponent: { field: [mechanicalHare] },
    });
    p.materialize(mercurialHeart);
    passEffectsStack(game);
    if (eligible) {
      const target = p.card(mechanicalHare);
      announceTrigger(
        game,
        [target],
        [[], [p.card(mercurialHeart)], [q.card(mechanicalHare)], [p.card(giantTortoise)]],
      );
      expect(object(target).counters.buff ?? 0).toBe(0);
      passEffectsStack(game);
      expect(object(target).counters.buff).toBe(1);
    }
    expect(game.state.decision).toBeNull();
    expect(object(q.card(mechanicalHare)).counters.buff ?? 0).toBe(0);
  });
