import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { sparkAlight } from "../cards/DOA/actions/spark-alight.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

export function proveEntryDrawDiscard(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  linked = false,
) {
  for (const actor of ["p1", "p2"])
    for (const spare of [0, 2])
      for (const deckSize of [0, 1, 3])
        for (const chooseNew of spare === 0 ? [true] : [false, true])
          it(`${actor}: spare=${spare}, deck=${deckSize}, discard drawn=${chooseNew}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const champion = enableAllTestElements(
              createClassBonusTestChampion(card, false, "activation-discount"),
            );
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  hand: [
                    card,
                    woodlandSquirrels,
                    woodlandSquirrels,
                    woodlandSquirrels,
                    ...Array.from({ length: spare }, () => sparkAlight),
                  ],
                  field: [woodlandSquirrels],
                  "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
                  graveyard: [sparkAlight],
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: { hand: [sparkAlight], "main-deck": [woodlandSquirrels] },
              },
            });
            let p = game.player(actor);
            const source = p.card(card).objectId,
              host = p.card(woodlandSquirrels, { zone: "field" }).objectId;
            const deck = p.zone("main-deck"),
              old = p.cards(sparkAlight, { zone: "hand" }),
              grave = p.zone("graveyard");
            const foreign = game.player(other).card(sparkAlight).objectId;
            p.activate(card, {
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              ...(linked ? { targets: { "intrinsic-link-target": [host] } } : {}),
            });
            const memory = p.zone("memory");
            p.pass();
            game.player(other).pass();
            expect(game.state.objects[source]!.zone).toBe("field");
            expect(p.zone("main-deck")).toEqual(deck);
            expect(p.zone("hand")).toEqual(old);
            expect(game.state.stack).toHaveLength(1);
            passEffectsStack(game);
            if (deckSize === 0) {
              expect(game.state.winnerIds).toEqual([game.player(other).id]);
              expect(p.zone("hand")).toEqual(old);
              expect(p.zone("graveyard")).toEqual(grave);
            } else {
              const drawn = deck[0]!;
              const chosen = chooseNew ? drawn : old[0]!;
              if (spare > 0) {
                expect(game.state.decision).toMatchObject({
                  kind: "resolve-effect-choice",
                  playerId: actor,
                });
                expect(p.zone("hand")).toEqual([...old, drawn]);
                for (const ids of [
                  [],
                  [foreign],
                  [source],
                  [host],
                  [memory[0]!.objectId],
                  [grave[0]!.objectId],
                  [chosen.objectId, chosen.objectId],
                ]) {
                  const before = game.state;
                  expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
                  expect(game.state).toEqual(before);
                }
                game = GrandArchiveTestEngine.fromState(
                  game.program,
                  restoreGrandArchiveMatchSnapshot(
                    game.program,
                    JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                  ),
                );
                p = game.player(actor);
                answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
                passEffectsStack(game);
              }
              expect(p.zone("main-deck")).toEqual(deck.slice(1));
              expect(p.zone("hand")).toEqual(
                [...old, drawn].filter((ref) => ref.objectId !== chosen.objectId),
              );
              expect(p.zone("graveyard")).toEqual([...grave, chosen]);
            }
            expect(p.zone("memory")).toEqual(memory);
            expect(
              game
                .player(other)
                .zone("hand")
                .map((ref) => ref.objectId),
            ).toEqual([foreign]);
            expect(game.state.objects[source]!.zone).toBe("field");
            expect(game.state.decision).toBeNull();
          });
}
