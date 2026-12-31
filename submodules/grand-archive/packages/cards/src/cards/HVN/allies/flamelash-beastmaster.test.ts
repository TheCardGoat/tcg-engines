import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { flamelashBeastmaster } from "./flamelash-beastmaster.ts";
import { it, expect } from "vitest";

/** @covers mvgmaalpko-a1 */
for (const matching of [true, false])
  it(`gives +3 power for one turn to a friendly Beast and excludes Animals, class=${matching}`, () => {
    const { game, p, q, object, stat, activateFor } = cardScenario(flamelashBeastmaster, {
      level: 3,
      matching,
      reserve: 3,
      zones: {
        hand: [flamelashBeastmaster],
        field: [lavasoulTiger, giantTortoise],
        "main-deck": copies(4),
      },
      opponent: { field: [lavasoulTiger], "main-deck": copies(4) },
    });
    const tiger = p.card(lavasoulTiger),
      foe = q.zone("field")[0]!;
    activateFor(flamelashBeastmaster, 2);
    passEffectsStack(game);
    if (matching) {
      announceTrigger(
        game,
        [tiger],
        [[], [q.card(lavasoulTiger)], [p.card(giantTortoise)], [p.card(flamelashBeastmaster)]],
      );
      passEffectsStack(game);
    }
    expect(stat(tiger, "power")).toBe(matching ? 8 : 5);
    p.declareAttack(tiger, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(matching ? 8 : 5);
    advanceToMain(game, q.id);
    expect(stat(tiger, "power")).toBe(5);
  });
