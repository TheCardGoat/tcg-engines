import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { goldenPawn } from "../allies/golden-pawn.ts";
import { pawnPiece } from "../tokens/pawn-piece.ts";
import { droppedBand } from "./dropped-band.ts";

/** @covers K5qIbjeqQd-a1 */
for (const actor of ["p1", "p2"])
  for (const [handCount, memoryCount] of [
    [0, 0],
    [1, 1],
    [3, 0],
    [0, 3],
    [1, 2],
    [2, 2],
  ] as const)
    for (const accept of [false, true])
      it(`${actor}: reveal ${handCount} hand and ${memoryCount} memory Chessmen, accept=${accept}`, () => {
        const champion = createClassBonusTestChampion(droppedBand, false, "activation-discount");
        const owner = {
          champion,
          zones: {
            field: [droppedBand],
            hand: [...Array.from({ length: handCount }, () => goldenPawn), woodlandSquirrels],
            memory: Array.from({ length: memoryCount }, () => goldenPawn),
          },
        };
        const foe = { champion, zones: { hand: [goldenPawn], memory: [goldenPawn] } };
        const game = GrandArchiveTestEngine.startFixture({
          definitions: [pawnPiece],
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(droppedBand);
        const hand = p.zone("hand"),
          memory = p.zone("memory"),
          opponentHand = q.zone("hand");
        const chess = [
          ...p.cards(goldenPawn, { zone: "hand" }),
          ...p.cards(goldenPawn, { zone: "memory" }),
        ];
        p.activateAbility(source, "K5qIbjeqQd-a1");
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        passEffectsStack(game);
        if (game.state.decision?.kind === "resolve-optional-effect") {
          answerDecision(game, "resolve-optional-effect", accept);
          passEffectsStack(game);
        }
        if (game.state.decision?.kind === "resolve-effect-choice") {
          const before = structuredClone(game.state);
          for (const bad of [
            [
              q.card(goldenPawn, { zone: "hand" }).objectId,
              ...chess.slice(0, 2).map((c) => c.objectId),
            ],
            [p.card(woodlandSquirrels).objectId, ...chess.slice(0, 2).map((c) => c.objectId)],
            Array(3).fill(chess[0]!.objectId),
          ]) {
            expect(() => answerDecision(game, "resolve-effect-choice", bad)).toThrow();
            expect(game.state).toEqual(before);
          }
          answerDecision(
            game,
            "resolve-effect-choice",
            chess.slice(0, 3).map((c) => c.objectId),
          );
          passEffectsStack(game);
        }
        expect(game.state.decision).toBeNull();
        const revealed = game.state.eventHistory.filter((event) => event.type === "card-revealed");
        expect(revealed.map((event) => event.objectId)).toEqual(
          accept && chess.length >= 3 ? chess.slice(0, 3).map((card) => card.objectId) : [],
        );
        expect(p.cards(pawnPiece, { zone: "field" })).toHaveLength(
          accept && chess.length >= 3 ? 1 : 0,
        );
        expect(p.zone("hand")).toEqual(hand);
        expect(p.zone("memory")).toEqual(memory);
        expect(q.zone("hand")).toEqual(opponentHand);
      });
