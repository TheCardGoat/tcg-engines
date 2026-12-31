import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { intrepidSpearman } from "./intrepid-spearman.ts";
import { it, expect } from "vitest";

/** @covers pal7cpvn96-a1 */
for (const level of [0, 1])
  for (const wind of [true, false])
    it(`reveals a random card on only the first combat hit and prevents only for Wind, level=${level}, Wind=${wind}`, () => {
      const { game, p, q, object } = cardScenario(intrepidSpearman, {
        level,
        firstPlayer: "playerTwo",
        zones: { field: [intrepidSpearman], memory: [wind ? whirlwindThreads : blitzMage] },
        opponent: { field: copies(2, giantTortoise) },
      });
      const ally = p.card(intrepidSpearman),
        card = p.zone("memory")[0]!,
        start = game.state.eventHistory.length;
      for (const [index, attacker] of q.cards(giantTortoise).entries()) {
        q.declareAttack(attacker, ally);
        game.resolveCombatWithoutRetaliation();
        const reveals = game.state.eventHistory
          .slice(start)
          .filter((e) => e.type === "card-revealed")
          .map((e) => e.objectId);
        expect(reveals).toEqual(level ? [card.objectId] : []);
        expect(object(card).zone).toBe("memory");
        if (index === 0 || (level && wind))
          expect(game.markedDamage(ally.objectId)).toBe(index + 1 - (level && wind ? 1 : 0));
        else expect(object(ally).zone).toBe("graveyard");
      }
    });
