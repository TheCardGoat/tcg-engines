import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { goldenPawn } from "../allies/golden-pawn.ts";
import { marchOn } from "../../SP4/attacks/march-on.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { goldenKnight } from "../allies/golden-knight.ts";
import { goldenRook } from "../allies/golden-rook.ts";
import { pawnPiece } from "../tokens/pawn-piece.ts";
import { summonPawn } from "./summon-pawn.ts";
import { it, expect } from "vitest";

/** @covers SM2A2o5hru-a1 */
for (const accept of [true, false])
  it(`may reveal three different Chessman cards across hand and memory to summon one Pawn, accept=${accept}`, () => {
    const { game, p, q, pay, object } = cardScenario(summonPawn, {
      reserve: 2,
      definitions: [pawnPiece],
      zones: {
        hand: [summonPawn, goldenRook, goldenKnight, giantTortoise],
        memory: [marchOn, goldenPawn],
      },
      opponent: { hand: [marchOn] },
    });
    const chosen = [p.card(goldenRook), p.card(goldenKnight), p.card(marchOn)];
    p.activate(summonPawn, { reservePayment: pay(2) });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", accept);
    if (accept) {
      const ids = chosen.map((c) => c.objectId),
        select = (cards: typeof ids) => answerDecision(game, "resolve-effect-choice", cards);
      for (const bad of [
        ids.slice(0, 2),
        [...ids.slice(0, 2), p.card(giantTortoise).objectId],
        [...ids.slice(0, 2), q.card(marchOn).objectId],
      ])
        expect(() => select(bad)).toThrow();
      select(ids);
    }
    passEffectsStack(game);
    expect(chosen.map((c) => object(c).zone)).toEqual(["hand", "hand", "memory"]);
    expect(p.cards(pawnPiece, { zone: "field" })).toHaveLength(Number(accept));
    expect(game.state.eventHistory.filter((e) => e.type === "card-revealed")).toHaveLength(
      accept ? 3 : 0,
    );
  });
