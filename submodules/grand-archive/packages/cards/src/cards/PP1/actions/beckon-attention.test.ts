import { pantheon } from "../../../testing/pantheon.ts";
import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { beckonAttention } from "./beckon-attention.ts";

/** @covers rTesQpssPz-a1 */
describe("Beckon Attention — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: beckonAttention, discount: 2 });
});

/** @covers rTesQpssPz-a2 */
for (const friendly of [true, false])
  for (const bonus of [true, false])
    it(`gains Favor only after redirecting a third party's attack, friendly defender=${friendly}, class=${bonus}`, () => {
      const { game, p, q, r, hero, object, activateFor, pass, hasFavor, opportunity } = pantheon(
        beckonAttention,
        {
          matching: bonus,
          firstPlayer: "playerTwo",
          reserve: 3,
          zones: { hand: [beckonAttention], field: [giantTortoise] },
          second: { field: [giantTortoise] },
          third: { field: [giantTortoise] },
        },
      );
      const attacker = q.card(giantTortoise),
        defender = (friendly ? p : r).card(giantTortoise);
      q.declareAttack(attacker, defender);
      opportunity(p);
      activateFor(beckonAttention, bonus ? 0 : 2);
      pass();
      expect(game.state.combat?.targetIds).toEqual([(friendly ? defender : hero).objectId]);
      expect(game.state.combat?.defendingPlayerIds).toEqual(friendly ? [p.id] : [r.id, p.id]);
      expect(object(hero).states.has("defending")).toBe(!friendly);
      expect(object(defender).states.has("defending")).toBe(friendly);
      expect(hasFavor()).toBe(!friendly);
      game.resolveCombatWithoutRetaliation();
      expect(object(p.card(pantheonBarrier)).counters.durability).toBe(5);
      expect(object(r.card(pantheonBarrier)).counters.durability).toBe(6);
    });
