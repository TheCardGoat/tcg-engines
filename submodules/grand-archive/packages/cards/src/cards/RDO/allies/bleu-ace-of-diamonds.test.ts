import { suitedTotals, playSuitedAce } from "../../../testing/cardistry-scenario.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { boltOfDiamonds } from "../../SP4/actions/bolt-of-diamonds.ts";
import { bleuAceOfDiamonds } from "./bleu-ace-of-diamonds.ts";
import { it, expect } from "vitest";

/** @covers k5Kid67duu-a1 */
for (const { total, count, field } of suitedTotals)
  for (let chosen = 0; chosen <= count; chosen++)
    it(`generates up to the exact Suited award in memory, total=${total}, chosen=${chosen}`, () => {
      const { game, p, q, object } = playSuitedAce(bleuAceOfDiamonds, field, [boltOfDiamonds]);
      if (count) {
        const before = game.state;
        for (const invalid of [-1, 0.5, count + 1])
          expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
        expect(game.state).toEqual(before);
        answerDecision(game, "resolve-effect-choice", chosen);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
      const bolts = p.cards(boltOfDiamonds);
      expect(bolts).toHaveLength(chosen);
      for (const c of bolts) expect(object(c)).toMatchObject({ zone: "memory", ownerId: p.id });
      expect(p.zone("memory")).toHaveLength(1 + chosen);
      expect(q.cards(boltOfDiamonds)).toHaveLength(0);
    });
