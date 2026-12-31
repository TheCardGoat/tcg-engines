import { omenScenario } from "../../../testing/omen-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { hulkingRearguard } from "../../PRD/allies/hulking-rearguard.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { marchOn } from "../../SP4/attacks/march-on.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nocturnesOblivion } from "./nocturnes-oblivion.ts";
import { it, expect } from "vitest";

/** @covers 1a5zdqgydt-a1 */
/** @covers 1a5zdqgydt-a2 */
for (const marked of [false, true])
  for (const distinct of [4, 5, 6])
    it(`requires five different reserve costs among own omens and banishes itself after destroying the target, costs=${distinct}, marked=${marked}`, () => {
      const cards = [
        woodlandSquirrels,
        marchOn,
        sparkAlight,
        blitzMage,
        giantTortoise,
        hulkingRearguard,
      ];
      const { game, p, q, object, activateFor } = omenScenario(
        nocturnesOblivion,
        [...cards.slice(0, distinct), woodlandSquirrels],
        {
          marked,
          reserve: 4,
          zones: { hand: [nocturnesOblivion] },
          opponent: { field: [giantTortoise], banishment: cards },
        },
      );
      const source = p.card(nocturnesOblivion),
        target = q.card(giantTortoise, { zone: "field" }),
        cost = marked && distinct >= 5 ? 1 : 3;
      activateFor(source, cost, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      expect(object(target).zone).toBe("graveyard");
      expect(object(source).zone).toBe("banishment");
      expect(object(source).counters.omen ?? 0).toBe(0);
    });
