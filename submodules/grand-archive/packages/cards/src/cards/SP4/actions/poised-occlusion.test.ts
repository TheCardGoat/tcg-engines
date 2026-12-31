import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { moonveilAndroid } from "../../MRC/allies/moonveil-android.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { poisedOcclusion } from "./poised-occlusion.ts";
import { it, expect } from "vitest";

/** @covers w64layznmh-a1 */
/** @covers w64layznmh-a2 */
for (const matching of [false, true])
  for (const own of [true, false])
    it(`negates a card activation and checks the owner and class, own=${own}, class=${matching}`, () => {
      const { p, q, game, pay, object } = cardScenario(poisedOcclusion, {
        matching,
        reserve: 5,
        firstPlayer: own ? "playerOne" : "playerTwo",
        zones: {
          field: [moonveilAndroid],
          hand: [poisedOcclusion, nascentBlast],
          "main-deck": [giantTortoise],
        },
        opponent: { hand: [nascentBlast, ...copies(3)] },
      });
      const actor = own ? p : q,
        hero = p.zone("field")[0]!,
        blast = actor.card(nascentBlast),
        android = p.card(moonveilAndroid);
      actor.activate(blast, {
        targets: { "target-1": [hero.objectId] },
        reservePayment: own
          ? pay(3)
          : q.cards(woodlandSquirrels).map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      const target = game.state.stack.at(-1)!.id;
      if (!own) q.pass();
      p.activate(poisedOcclusion, {
        targets: { "target-activation": [target] },
        reservePayment: pay(2),
      });
      expect(object(blast).zone).toBe("effects-stack");
      expect(object(android).counters.buff ?? 0).toBe(0);
      const restored = resumeScenario(game);
      passEffectsStack(restored.game);
      expect(restored.game.state.decision).toBeNull();
      expect(restored.object(blast)).toMatchObject({ zone: "memory", ownerId: actor.id });
      expect(restored.object(hero).damage).toBe(0);
      expect(restored.object(hero).states.has("distant")).toBe(matching);
      expect(restored.p.zone("main-deck")).toHaveLength(matching ? 0 : 1);
      expect(restored.object(p.zone("main-deck")[0]!).zone).toBe(matching ? "memory" : "main-deck");
    });
