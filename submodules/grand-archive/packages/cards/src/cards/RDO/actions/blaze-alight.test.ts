import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { aeneanWard } from "../../PRD/actions/aenean-ward.ts";
import { blazeAlight } from "./blaze-alight.ts";
import { it, expect } from "vitest";

/** @covers iyvrYzBHVg-a1 */
for (const matching of [true, false])
  for (const ally of [true, false])
    it(`bypasses prevention and applies just the correct damage, class=${matching}, ally=${ally}`, () => {
      const { p, q, game, pay, activateFor } = cardScenario(blazeAlight, {
        matching,
        reserve: 4,
        zones: { hand: [blazeAlight, aeneanWard], field: [trainingSword] },
        opponent: { field: [giantTortoise] },
      });
      const target = ally ? q.card(giantTortoise) : q.zone("field")[0]!,
        targets = { "target-1": [target.objectId] },
        spell = p.card(blazeAlight);
      p.activate(aeneanWard, { targets, reservePayment: pay(1) });
      passEffectsStack(game);
      expect(() =>
        p.activate(spell, {
          reservePayment: pay(2),
          targets: { "target-1": [p.card(trainingSword).objectId] },
        }),
      ).toThrow();
      activateFor(blazeAlight, 2, { targets });
      passEffectsStack(game);
      expect(game.markedDamage(target.objectId)).toBe(matching ? 5 : 3);
      expect(game.state.eventHistory.filter((e) => e.type === "damage-marked")).toMatchObject([
        { sourceId: spell.objectId, amount: matching ? 5 : 3, preventable: false },
      ]);
    });
