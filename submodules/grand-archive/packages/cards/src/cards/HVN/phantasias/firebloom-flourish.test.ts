import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { firebloomFlourish } from "./firebloom-flourish.ts";
import { it, expect } from "vitest";

/** @covers prbwzihwyh-a1 */
/** @covers prbwzihwyh-a2 */
for (const matching of [true, false])
  for (const diao of [true, false])
    for (const influence of [4, 5])
      it(`checks influence at end, then class for the separate damage trigger, Diao=${diao}, class=${matching}, influence=${influence}`, () => {
        const { game, p, q, object } = cardScenario(firebloomFlourish, {
          matching,
          name: diao ? "Diao Chan" : "Other",
          zones: {
            field: [firebloomFlourish, giantTortoise],
            hand: copies(influence - 1),
            memory: copies(1),
            "main-deck": copies(4),
          },
          opponent: { "main-deck": copies(3) },
        });
        const hero = p.zone("field")[0]!,
          foe = q.zone("field")[0]!,
          draw = p.zone("main-deck")[0]!;
        advanceToPhase(game, p.id, "end");
        passEffectsStack(game);
        const benefit = diao && influence <= 4;
        expect(object(draw).zone).toBe(benefit ? "memory" : "main-deck");
        expect(object(hero).counters["named:glimmer"] ?? 0).toBe(Number(benefit));
        advanceToPhase(game, p.id, "recollection", game.state.turn.number);
        if (matching) announceTrigger(game, [foe], [[p.card(giantTortoise)], []]);
        passEffectsStack(game);
        expect(object(foe).damage).toBe(Number(matching));
        expect(object(hero).damage).toBe(0);
      });
