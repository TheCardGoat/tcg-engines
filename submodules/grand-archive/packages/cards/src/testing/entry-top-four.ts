import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { sparkAlight } from "../cards/DOA/actions/spark-alight.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";
export function proveEntryTopFour(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  cost: number,
) {
  for (const actor of ["p1", "p2"])
    for (const length of [0, 1, 3, 4, 6])
      for (const reverse of [false, true])
        it(`${actor}: deck=${length}, reverse=${reverse}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(card, false, "activation-discount");
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              preserveMainDeckOrder: true,
              zones: {
                hand: [card, ...Array.from({ length: cost }, () => woodlandSquirrels), sparkAlight],
                "main-deck": Array.from({ length }, (_, i) =>
                  i % 2 ? sparkAlight : woodlandSquirrels,
                ),
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: { hand: [sparkAlight], "main-deck": [woodlandSquirrels] },
            },
          });
          let p = game.player(actor);
          const source = p.card(card).objectId;
          const deck = p.zone("main-deck"),
            held = p.card(sparkAlight, { zone: "hand" });
          const opponent = game.player(other).zone("main-deck");
          p.activate(card, {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
          const memory = p.zone("memory");
          p.pass();
          game.player(other).pass();
          expect(p.zone("main-deck")).toEqual(deck);
          expect(game.state.objects[source]!.zone).toBe("field");
          passEffectsStack(game);
          const looked = deck.slice(0, 4),
            ordered = reverse ? [...looked].reverse() : looked;
          if (game.state.decision) {
            expect(game.state.decision).toMatchObject({
              kind: "resolve-effect-choice",
              playerId: actor,
            });
            for (const ids of [
              [],
              looked.slice(1).map((ref) => ref.objectId),
              [held.objectId, ...looked.slice(1).map((ref) => ref.objectId)],
              [
                game.player(other).card(sparkAlight).objectId,
                ...looked.slice(1).map((ref) => ref.objectId),
              ],
              Array.from({ length: Math.max(2, looked.length) }, () => looked[0]!.objectId),
              ...(deck.length > 4
                ? [[deck[4]!.objectId, ...looked.slice(1).map((ref) => ref.objectId)]]
                : []),
            ]) {
              const before = game.state;
              expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
              expect(game.state).toEqual(before);
            }
            expect(
              game.view(game.player(other).id).players.find((player) => player.id === actor)!.zones[
                "main-deck"
              ].visibility,
            ).toBe("hidden");
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            p = game.player(actor);
            answerDecision(
              game,
              "resolve-effect-choice",
              ordered.map((ref) => ref.objectId),
            );
            passEffectsStack(game);
          } else expect(looked.length).toBeLessThanOrEqual(1);
          expect(p.zone("main-deck")).toEqual([...ordered, ...deck.slice(4)]);
          expect(p.zone("hand")).toEqual([held]);
          expect(p.zone("memory")).toEqual(memory);
          expect(game.player(other).zone("main-deck")).toEqual(opponent);
          expect(
            game.state.eventHistory.filter((event) => event.type === "card-revealed"),
          ).toHaveLength(0);
          expect(game.state.winnerIds).toEqual([]);
          expect(game.state.decision).toBeNull();
        });
}
