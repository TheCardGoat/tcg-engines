import {
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
  answerDecision,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { briarSchwartzKing } from "../../DTR/allies/briar-schwartz-king.ts";
import { queenPiece } from "../../PTM/tokens/queen-piece.ts";
import { weissBishop } from "../../PTM/allies/weiss-bishop.ts";
import { goldenKnight } from "../../PTM/allies/golden-knight.ts";
import { goldenRook } from "../../PTM/allies/golden-rook.ts";
import { goldenPawn } from "../../PTM/allies/golden-pawn.ts";
import { describe, it, expect } from "vitest";
import { goldenCheckmate } from "./golden-checkmate.ts";
import { proveCommandAttack } from "../../../testing/command-attack.ts";

/** @covers KbE9R1mi3n-a1 */
describe("Golden Checkmate — Command", () => {
  proveCommandAttack({ card: goldenCheckmate });
});

/** @covers KbE9R1mi3n-a2 */
/** @covers KbE9R1mi3n-a3 */
for (const bonus of [true, false])
  for (const distinct of [1, 2, 3, 4, 5, 6])
    it(`charges per distinct Chessman rank and wins on the next recollection with Alice, ranks=${distinct}, Alice=${bonus}`, () => {
      const ranks = [
        goldenKnight,
        goldenRook,
        goldenPawn,
        weissBishop,
        queenPiece,
        briarSchwartzKing,
      ].slice(0, distinct);
      const { game, p, q, object, activateFor } = cardScenario(goldenCheckmate, {
        name: bonus ? "Alice" : "Other",
        reserve: 16,
        zones: { field: [...ranks, goldenKnight], hand: [goldenCheckmate], "main-deck": copies(3) },
        opponent: { field: [briarSchwartzKing], "main-deck": copies(3) },
      });
      const hero = p.zone("field")[0]!,
        knight = p.cards(goldenKnight)[0]!,
        foe = q.zone("field")[0]!;
      activateFor(goldenCheckmate, bonus ? 15 - 2 * distinct : 15, {
        attackAttackerId: knight.objectId,
      });
      expect(object(knight).states.has("rested")).toBe(true);
      expect(object(hero).states.has("rested")).toBe(false);
      passEffectsStack(game);
      answerDecision(game, "declare-resolved-attack", {
        attackerId: knight.objectId,
        targetIds: [foe.objectId],
      });
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(5);
      expect(game.state.winnerIds).toEqual([]);
      advanceToMain(game, q.id);
      expect(game.state.winnerIds).toEqual([]);
      advanceToPhase(game, p.id, "recollection");
      passEffectsStack(game);
      expect(game.state.winnerIds).toEqual(bonus ? [p.id] : []);
    });
