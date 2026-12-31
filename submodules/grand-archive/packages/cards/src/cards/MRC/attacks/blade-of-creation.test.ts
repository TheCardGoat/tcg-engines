import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { memoriteShardwing } from "../../PTM/tokens/memorite-shardwing.ts";
import { flowerbud } from "../../HVN/tokens/flowerbud.ts";
import { bladeOfCreation } from "./blade-of-creation.ts";
import { it, expect } from "vitest";

/** @covers iqs2hipwsc-a1 */
for (const matching of [true, false])
  for (const n of [0, 1, 6, 7, 8])
    it(`counts friendly tokens of different types and floors the Attack cost at zero, matching=${matching}, tokens=${n}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(bladeOfCreation, {
        matching,
        reserve: 8,
        zones: {
          field: [
            giantTortoise,
            ...copies(Math.floor(n / 2), flowerbud),
            ...copies(Math.ceil(n / 2), memoriteShardwing),
          ],
          hand: [bladeOfCreation],
        },
        opponent: { field: [flowerbud] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!;
      activateFor(bladeOfCreation, matching ? Math.max(0, 7 - n) : 7, {
        attackAttackerId: hero.objectId,
      });
      passEffectsStack(game);
      answerDecision(game, "declare-resolved-attack", {
        attackerId: hero.objectId,
        cleavePlayerId: q.id,
        targetIds: [],
      });
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(4);
    });
