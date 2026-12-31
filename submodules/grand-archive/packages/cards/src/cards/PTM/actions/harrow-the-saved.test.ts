import { curseScenario } from "../../../testing/curse-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { rileTheAbyss } from "../../DTR/actions/rile-the-abyss.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { mistyWhispertail } from "../allies/misty-whispertail.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { oneiricKey } from "../items/oneiric-key.ts";
import { harrowTheSaved } from "./harrow-the-saved.ts";
import { it, expect } from "vitest";

/** @covers mLoz5CAeSU-a1 */
/** @covers mLoz5CAeSU-a2 */
for (const bonus of [true, false])
  for (const friendly of [0, 1])
    for (const count of [0, 2])
      it(`checks the Curse host and recovers for eligible Specters actually moved, Alice=${bonus}, own=${friendly}, count=${count}`, () => {
        const { game, p, q, object, hero, activateFor, pay } = curseScenario(harrowTheSaved, {
          name: bonus ? "Alice" : "Other",
          friendly,
          hostile: 1 - friendly,
          reserve: 10,
          zones: {
            hand: [harrowTheSaved, nascentBlast],
            banishment: [
              oneiricKey,
              giantTortoise,
              ...[mistyWhispertail, rileTheAbyss].slice(0, count),
            ],
          },
          opponent: { banishment: [mistyWhispertail] },
        });
        p.activate(nascentBlast, {
          targets: { "target-1": [hero.objectId] },
          reservePayment: pay(3),
        });
        passEffectsStack(game);
        expect(object(hero).damage).toBe(3);
        activateFor(harrowTheSaved, bonus && friendly ? 3 : 6);
        passEffectsStack(game);
        expect(object(hero).damage).toBe(3 - count);
        expect(object(p.card(oneiricKey)).zone).toBe("banishment");
        expect(object(p.card(giantTortoise)).zone).toBe("banishment");
        expect(object(q.card(mistyWhispertail)).zone).toBe("banishment");
        expect(p.zone("banishment")).toHaveLength(2);
        for (const card of [mistyWhispertail, rileTheAbyss].slice(0, count))
          expect(object(p.card(card)).zone).toBe("graveyard");
      });
