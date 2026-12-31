import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ardentCloudstriker } from "./ardent-cloudstriker.ts";
import { it, expect } from "vitest";

/** @covers 4kpotk5hvr-a1 */
for (const west of [false, true])
  for (const champion of [true, false])
    it(`boosts only a westward champion attack, West=${west}, champion=${champion}`, () => {
      const { game, p, q, stat } = currentsCardFixture("p2", {
        field: [ardentCloudstriker, giantTortoise],
      });
      if (west) {
        chooseCurrents(game, p.id, "west");
        passEffectsStack(game);
      }
      const ally = p.card(ardentCloudstriker),
        foe = champion ? q.zone("field")[0]! : q.card(giantTortoise);
      p.declareAttack(ally, foe);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(foe.objectId)).toBe(champion && west ? 6 : 3);
      expect(stat(ally, "power")).toBe(3);
    });
