import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { fluffyShopkeep } from "./fluffy-shopkeep.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
/** @covers px60u5n1do-a2 */
describe("Fluffy Shopkeep — optional material payment", () => {
  for (const actor of ["p1", "p2"])
    for (const count of [0, 1, 2, 3])
      for (const accept of [false, true])
        it(`${actor}: material=${count}, accept=${accept}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = enableAllTestElements(
            createClassBonusTestChampion(fluffyShopkeep, false, "activation-discount"),
          );
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              zones: {
                hand: [fluffyShopkeep, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
                "material-deck": Array.from({ length: count }, () => trainingSword),
                "main-deck": [woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: { id: other, champion, zones: { "material-deck": [trainingSword] } },
          });
          let p = game.player(actor);
          const material = p.zone("material-deck"),
            deck = p.zone("main-deck");
          const foreign = game.player(other).card(trainingSword).objectId;
          p.activate(fluffyShopkeep, {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
          const memory = p.zone("memory");
          passEffectsStack(game);
          if (count < 2) expect(game.state.decision).toBeNull();
          else {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-optional-effect",
              playerId: actor,
            });
            answerDecision(game, "resolve-optional-effect", accept);
            passEffectsStack(game);
            if (accept && count > 2) {
              expect(game.state.decision).toMatchObject({
                kind: "resolve-effect-choice",
                playerId: actor,
              });
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              p = game.player(actor);
              for (const ids of [
                [],
                [material[0]!.objectId],
                [material[0]!.objectId, material[0]!.objectId],
                [material[0]!.objectId, foreign],
                [material[0]!.objectId, memory[0]!.objectId],
                ...(count === 3 ? [material.map((ref) => ref.objectId)] : []),
              ]) {
                const before = game.state;
                expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
                expect(game.state).toEqual(before);
              }
              answerDecision(
                game,
                "resolve-effect-choice",
                material.slice(-2).map((ref) => ref.objectId),
              );
              passEffectsStack(game);
            }
          }
          const paid = count >= 2 && accept;
          expect(p.zone("material-deck")).toEqual(paid ? material.slice(0, -2) : material);
          expect(new Set(p.zone("banishment"))).toEqual(new Set(paid ? material.slice(-2) : []));
          expect(p.zone("memory")).toEqual(paid ? [...memory, deck[0]!] : memory);
          expect(p.zone("main-deck")).toEqual(paid ? deck.slice(1) : deck);
          expect(p.zone("hand")).toHaveLength(0);
          expect(
            game
              .player(other)
              .zone("material-deck")
              .map((ref) => ref.objectId),
          ).toEqual([foreign]);
          expect(game.state.decision).toBeNull();
        });
});
