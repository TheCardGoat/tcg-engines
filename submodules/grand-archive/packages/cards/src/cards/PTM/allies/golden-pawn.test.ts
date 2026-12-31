import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  passEffectsStack,
  declareResolvedAttack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { marchOn } from "../../SP4/attacks/march-on.ts";
import { goldenKnight } from "./golden-knight.ts";
import { queenPiece } from "../tokens/queen-piece.ts";
import { describe, it, expect } from "vitest";
import { goldenPawn } from "./golden-pawn.ts";
import { proveDeathDraw } from "../../../testing/death-draw.ts";
import { ferventBeastmaster } from "../../DOA/allies/fervent-beastmaster.ts";

/** @covers Lewf9sfv9m-a2 */
describe("goldenPawn death draw", () =>
  proveDeathDraw({ card: goldenPawn, abilityId: "Lewf9sfv9m-a2", attacker: ferventBeastmaster }));

/** @covers Lewf9sfv9m-a1 */
/** @covers Lewf9sfv9m-a3 */
for (const bonus of [true, false])
  for (const amount of [6, 7, 8])
    for (const accept of [true, false])
      it(`needs another friendly Chessman for Taunt, promotes by sacrifice on a seven damage hit, Alice=${bonus}, damage=${amount}, accept=${accept}`, () => {
        const boost = entryConditionResponse("promotion", {
          kind: "add-counter",
          subject: {
            kind: "each",
            collection: {
              zones: ["field"],
              player: "controller",
              filter: { kind: "subtype", oneOf: ["PAWN"] },
            },
          },
          counter: "buff",
          amount: amount - 1,
        });
        const { game, p, q, object, pay } = cardScenario(goldenPawn, {
          name: bonus ? "Alice" : "Other",
          reserve: 4,
          definitions: [queenPiece],
          zones: {
            field: [goldenPawn],
            hand: [boost, marchOn, goldenKnight],
            "main-deck": copies(2),
          },
          opponent: { field: [goldenKnight] },
        });
        const pawn = p.card(goldenPawn),
          foe = q.zone("field")[0]!,
          taunt = () =>
            grandArchiveObjectActiveKeywords(game.program, game.state, object(pawn)).some(
              (k) => k.name === "taunt",
            );
        expect(taunt()).toBe(false);
        p.activate(goldenKnight, { reservePayment: pay(3) });
        passEffectsStack(game);
        expect(taunt()).toBe(true);
        p.activate(boost);
        passEffectsStack(game);
        p.activate(marchOn, { attackAttackerId: pawn.objectId, reservePayment: pay(1) });
        passEffectsStack(game);
        declareResolvedAttack(game, pawn.objectId, foe.objectId, "command the Pawn");
        if (bonus) {
          advanceCombatToTrigger(game, "Lewf9sfv9m-a3");
          passEffectsStack(game);
          if (amount >= 7) answerDecision(game, "resolve-optional-effect", accept);
        }
        game.resolveCombatWithoutRetaliation();
        const promoted = amount >= 7 && bonus && accept;
        expect(object(foe).damage).toBe(amount);
        expect(object(pawn).zone).toBe(promoted ? "graveyard" : "field");
        expect(p.cards(queenPiece, { zone: "field" })).toHaveLength(Number(promoted));
      });
