import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { createLineageTestChampion } from "./champion-lineage.ts";
import { enableAllTestElements, requireSingleFace } from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";

type Card = GrandArchiveAnyCard<GrandArchiveAbilityDefinition>;

/** Champion Bonus 1–3 and Fast Activation 1: name, rather than class, enables fast timing. */
export function proveChampionBonusFastActivation({
  card,
  name,
  reserveCost,
  sacrifice,
  definitions = [],
}: {
  card: Card;
  name: string;
  reserveCost: number;
  sacrifice?: Card;
  definitions?: readonly Card[];
}): void {
  for (const matchingName of [false, true])
    for (const matchingClass of [false, true])
      for (const window of ["main", "response", "opponent"] as const) {
        it(`uses champion name=${matchingName}, class=${matchingClass} in ${window}`, () => {
          const base = createLineageTestChampion(card, matchingName ? name : "Unrelated");
          const face = requireSingleFace(base);
          const champion = enableAllTestElements({
            ...base,
            layout: {
              kind: "single-faced",
              face: {
                ...face,
                typeLine: {
                  ...face.typeLine,
                  classes: matchingClass ? face.typeLine.classes : ["SPIRIT"],
                  subtypes: matchingClass ? face.typeLine.subtypes : ["SPIRIT"],
                },
              },
            },
          });
          const game = GrandArchiveTestEngine.startFixture({
            definitions,
            firstPlayer: window === "opponent" ? "playerTwo" : "playerOne",
            playerOne: {
              champion,
              zones: {
                hand: [card, ...Array.from({ length: reserveCost + 1 }, () => woodlandSquirrels)],
                field: sacrifice ? [sacrifice] : [],
                "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: { champion },
          });
          const p = game.player("player-one");
          if (window === "response") p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
          if (window === "opponent") game.player("player-two").pass();
          const pending = game.state.stack.length;
          expect(pending).toBe(window === "response" ? 1 : 0);
          const source = p.card(card, { zone: "hand" });
          const sacrificeId = sacrifice ? p.card(sacrifice, { zone: "field" }).objectId : undefined;
          const payment = {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, reserveCost)
              .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
            ...(sacrificeId ? { costSelections: [[sacrificeId]] } : {}),
          };
          const discoverable = p
            .legalCommands()
            .some(
              ({ command }) =>
                command.move === "activate-card" && command.cardId === source.objectId,
            );
          if (!matchingName && window !== "main") {
            expect(discoverable).toBe(false);
            const before = game.state;
            expect(() => p.activate(source, payment)).toThrow(/slow|speed|timing/i);
            expect(game.state).toEqual(before);
            return;
          }
          if (sacrificeId) {
            const before = game.state;
            expect(() => p.activate(source, { ...payment, costSelections: [] })).toThrow();
            expect(game.state).toEqual(before);
          }
          p.activate(source, payment);
          // Bot discovery is bounded; legality is proved by the public activation above.
          expect(game.state.objects[source.objectId]?.zone).toBe("effects-stack");
          expect(game.state.stack).toHaveLength(pending + 1);
          expect(p.zone("memory")).toHaveLength(reserveCost);
          if (sacrificeId)
            expect(p.zone("field").map((ref) => ref.objectId)).not.toContain(sacrificeId);
          passEffectsStack(game);
          expect(game.state.decision).toBeNull();
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.objects[source.objectId]?.zone).toBe("graveyard");
        });
      }
}
