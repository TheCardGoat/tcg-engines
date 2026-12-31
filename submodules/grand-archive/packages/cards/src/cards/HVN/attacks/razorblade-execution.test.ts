import { passEffectsStack, declareResolvedAttack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { whirlwindThreads } from "../actions/whirlwind-threads.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { razorbladeExecution } from "./razorblade-execution.ts";

/** @covers myvztzk3v8-a1 */
describe("Razorblade Execution — Imbue keyword", () => {
  proveImbueKeyword({
    card: razorbladeExecution,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
  });
});

/** @covers myvztzk3v8-a2 */
for (const matching of [true, false])
  for (const imbued of [true, false])
    for (const kill of [true, false])
      it(`requires a kill, Imbue and Class Bonus for the preparation counter, kill=${kill}, imbued=${imbued}, class=${matching}`, () => {
        const defender = kill ? blitzMage : giantTortoise;
        const { game, p, q, object } = cardScenario(razorbladeExecution, {
          matching,
          zones: { hand: [razorbladeExecution, ...copies(3, whirlwindThreads)] },
          opponent: { field: [defender] },
        });
        const hero = p.zone("field")[0]!,
          ally = q.card(defender);
        p.activate(razorbladeExecution, {
          attackAttackerId: hero.objectId,
          revealForImbue: imbued,
          reservePayment: p
            .cards(whirlwindThreads)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
        passEffectsStack(game);
        declareResolvedAttack(game, hero.objectId, ally.objectId, "Razorblade Execution");
        game.resolveCombatWithoutRetaliation();
        expect(object(ally).zone).toBe(kill ? "graveyard" : "field");
        expect(object(hero).counters.preparation ?? 0).toBe(matching && imbued && kill ? 1 : 0);
      });
