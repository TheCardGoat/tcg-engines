import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { surgingSearch } from "../actions/surging-search.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { stormbladeSquire } from "./stormblade-squire.ts";
import { it, expect } from "vitest";

/** @covers 2hlW5LWSTe-a1 */
for (const accept of [false, true])
  for (const extra of [0, 1])
    it(`uses the reserve cost of the random banishment to scavenge, accept=${accept}, beyond limit=${extra}`, () => {
      const { p, q, game, object } = cardScenario(stormbladeSquire, {
        zones: {
          field: [stormbladeSquire],
          memory: [blitzMage],
          "main-deck": [...copies(4 + extra), surgingSearch, ...copies(3)],
        },
      });
      const card = p.zone("main-deck")[4 + extra]!,
        payment = p.card(blitzMage);
      p.declareAttack(p.card(stormbladeSquire), q.zone("field")[0]!);
      passEffectsStack(game);
      answerDecision(game, "resolve-optional-effect", accept);
      passEffectsStack(game);
      expect(object(payment).zone).toBe(accept ? "banishment" : "memory");
      expect(object(card).zone).toBe(accept && !extra ? "hand" : "main-deck");
      game.resolveCombatWithoutRetaliation();
    });
