import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { whirlwindThreads } from "./whirlwind-threads.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { squallbindPounce } from "./squallbind-pounce.ts";

/** @covers ep3ajxiyd3-a1 */
describe("Squallbind Pounce — Imbue keyword", () => {
  proveImbueKeyword({
    card: squallbindPounce,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers ep3ajxiyd3-a2 */
/** @covers ep3ajxiyd3-a3 */
for (const imbued of [true, false])
  for (const choose of [true, false])
    it(`separates the Ranger from the attacking ally, imbued=${imbued}, choose=${choose}`, () => {
      const { game, p, q, object } = cardScenario(squallbindPounce, {
        zones: {
          field: [blitzMage, giantTortoise],
          hand: [squallbindPounce, ...copies(2, whirlwindThreads)],
        },
      });
      const ranger = p.zone("field")[0]!,
        attacker = p.card(blitzMage),
        foe = q.zone("field")[0]!;
      const cast = (first: (typeof ranger)[], second: (typeof ranger)[]) =>
        p.activate(squallbindPounce, {
          revealForImbue: imbued,
          reservePayment: p
            .cards(whirlwindThreads)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
          targets: {
            "target-1": first.map((c) => c.objectId),
            "ep3ajxiyd3-a3:target-1": second.map((c) => c.objectId),
          },
        });
      expect(() => cast([], [attacker])).toThrow();
      p.declareAttack(attacker, foe);
      expect(() => cast([attacker], [])).toThrow();
      expect(() => cast([ranger], [p.card(giantTortoise)])).toThrow();
      cast(choose ? [ranger] : [], choose ? [attacker] : []);
      passEffectsStack(game);
      expect(object(ranger).states.has("distant")).toBe(choose);
      const suppressed = imbued && choose;
      expect(object(attacker).zone).toBe(suppressed ? "banishment" : "field");
      if (game.state.combat) game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(suppressed ? 0 : 3);
      advanceToPhase(game, p.id, "end");
      passEffectsStack(game);
      expect(object(attacker).zone).toBe("field");
    });
