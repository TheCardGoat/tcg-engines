import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { rileTheAbyss } from "../../DTR/actions/rile-the-abyss.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { mistyWhispertail } from "../allies/misty-whispertail.ts";
import { spectralHaunting } from "./spectral-haunting.ts";
import { it, expect } from "vitest";

/** @covers Dtr3jPRAFJ-a1 */
/** @covers Dtr3jPRAFJ-a2 */
for (const bonus of [true, false])
  for (const specter of [true, false])
    it(`returns only a friendly ally card and banishes it when it would leave, Alice=${bonus}, Specter=${specter}`, () => {
      const ally = specter ? mistyWhispertail : giantTortoise;
      const { p, q, game, object, pay, activateFor } = cardScenario(spectralHaunting, {
        name: bonus ? "Alice" : "Other",
        reserve: 9,
        zones: { hand: [spectralHaunting, reclaim], graveyard: [ally, rileTheAbyss] },
        opponent: { graveyard: [ally] },
      });
      const target = p.card(ally),
        price = bonus && specter ? 2 : 6;
      const options = (id: typeof target.objectId) => ({ targets: { "target-ally-card": [id] } });
      for (const invalid of [p.card(rileTheAbyss), q.card(ally)]) {
        expect(() =>
          p.activate(spectralHaunting, {
            ...options(invalid.objectId),
            reservePayment: pay(price),
          }),
        ).toThrow();
      }
      activateFor(spectralHaunting, price, options(target.objectId));
      passEffectsStack(game);
      expect(object(target).zone).toBe("field");
      expect(object(target).states.has("ephemeral")).toBe(true);
      p.activate(reclaim, { targets: { "target-1": [target.objectId] }, reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(target).zone).toBe("banishment");
      expect(object(target).states.has("ephemeral")).toBe(false);
    });
