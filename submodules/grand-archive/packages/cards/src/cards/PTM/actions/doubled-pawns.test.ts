import { describe } from "vitest";
import { doubledPawns } from "./doubled-pawns.ts";
import { pawnPiece } from "../../PTM/tokens/pawn-piece.ts";
import { proveSummonAction } from "../../../testing/summon-action.ts";
/** @covers OQVvVANhJh-a1 */
describe("doubledPawns", () => {
  proveSummonAction({ card: doubledPawns, cost: 3, tokens: [{ card: pawnPiece, count: 2 }] });
});

import { expect, it } from "vitest";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";

/** @covers OQVvVANhJh-a2 */
describe("Doubled Pawns — Alice recollection Taunt", () => {
  for (const actor of ["p1", "p2"])
    for (const alice of [false, true])
      for (const timing of [
        "own-main",
        "opponent-main",
        "own-recollection",
        "opponent-recollection",
      ] as const)
        it(`${actor}: Alice=${alice}, activation=${timing}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          // Blank lineage champions isolate the bonus from real champion abilities.
          const champion = enableAllTestElements(lineageTestChampion(alice ? "Alice" : "Other", 0));
          const deck = Array.from({ length: 16 }, () => woodlandSquirrels);
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [pawnPiece],
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [pawnPiece, giantTortoise],
                hand: [doubledPawns, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
                "main-deck": deck,
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: { field: [pawnPiece, woodlandSquirrels], "main-deck": deck },
            },
          });
          const turnPlayer = timing.startsWith("own") ? actor : other;
          if (timing.endsWith("recollection")) advanceToRecollection(game, turnPlayer);
          else advanceToMain(game, turnPlayer);
          const wait = game.waitState();
          if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
          if (wait.playerId !== actor) game.player(wait.playerId).pass();
          expect(game.state.turn.phase).toBe(
            timing.endsWith("recollection") ? "recollection" : "main",
          );
          const original = game.player(actor).card(pawnPiece).objectId;
          const opposing = game.player(other).card(pawnPiece).objectId;
          game.player(actor).activate(doubledPawns, {
            reservePayment: game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 3)
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
          expect(game.player(actor).cards(pawnPiece, { zone: "field" })).toHaveLength(1);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          const pawns = game.player(actor).cards(pawnPiece, { zone: "field" });
          expect(pawns).toHaveLength(3);
          const hasTaunt = (id: typeof original) =>
            grandArchiveObjectActiveKeywords(
              game.program,
              game.state,
              game.state.objects[id]!,
            ).some((keyword) => keyword.name === "taunt");
          const enabled = alice && timing === "opponent-recollection";
          for (const pawn of pawns)
            expect(hasTaunt(pawn.objectId)).toBe(enabled && pawn.objectId !== original);
          expect(hasTaunt(opposing)).toBe(false);
          // Taunt must change attack legality, not merely the displayed keyword.
          if (turnPlayer === other) {
            advanceToMain(game, other);
            const before = game.state;
            const attack = () =>
              game
                .player(other)
                .declareAttack(woodlandSquirrels, game.player(actor).card(champion));
            if (enabled) {
              expect(attack).toThrow();
              expect(game.state).toEqual(before);
              game
                .player(other)
                .declareAttack(
                  woodlandSquirrels,
                  pawns.find((pawn) => pawn.objectId !== original)!,
                );
            } else attack();
            // Restore before the legal attack so expiry checks don't kill a Pawn.
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(before))),
              ),
            );
          }
          advanceToRecollection(game, turnPlayer === actor ? other : actor);
          for (const pawn of pawns) expect(hasTaunt(pawn.objectId)).toBe(false);
          expect(game.player(actor).cards(pawnPiece, { zone: "field" })).toHaveLength(3);
        });
});
