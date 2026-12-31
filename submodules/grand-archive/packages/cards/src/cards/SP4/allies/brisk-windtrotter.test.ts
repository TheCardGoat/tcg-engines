import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { briskWindtrotter } from "./brisk-windtrotter.ts";
import { it, expect } from "vitest";

/** @covers mala1jaff7-a1 */
/** @covers mala1jaff7-a2 */
for (const level of [1, 2, 3])
  for (const separate of [false, true])
    it(`buffs other friendly allies with independent entry targets, level=${level}, split=${separate}`, () => {
      const { p, q, game, object, pay } = cardScenario(briskWindtrotter, {
        level,
        reserve: 2,
        zones: { hand: [briskWindtrotter], field: [giantTortoise, blitzMage] },
        opponent: { field: [galesMare] },
      });
      const a = p.card(giantTortoise),
        b = p.card(blitzMage),
        source = p.card(briskWindtrotter);
      p.activate(source, { reservePayment: pay(2) });
      passEffectsStack(game);
      const d = currentDecision(game);
      if (d?.kind === "order-triggered-abilities")
        answerDecision(game, d.kind, d.pendingTriggerIds);
      for (const target of [a, separate ? b : a].slice(0, level >= 2 ? 2 : 1)) {
        announceTrigger(game, [target], [[source], [q.card(galesMare)], []]);
      }
      const ids = game.state.stack.flatMap((s) =>
        s.kind === "triggered-ability" ? [s.ability.id] : [],
      );
      expect(ids.sort()).toEqual(
        (level >= 2 ? ["mala1jaff7-a1", "mala1jaff7-a2"] : ["mala1jaff7-a1"]).sort(),
      );
      expect(object(a).counters.buff ?? 0).toBe(0);
      passEffectsStack(game);
      expect(object(a).counters.buff).toBe(level >= 2 && !separate ? 2 : 1);
      expect(object(b).counters.buff ?? 0).toBe(level >= 2 && separate ? 1 : 0);
      expect(object(source).counters.buff ?? 0).toBe(0);
    });
