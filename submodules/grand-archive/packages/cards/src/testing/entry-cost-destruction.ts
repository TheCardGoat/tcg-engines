import type {
  GrandArchiveAbilityDefinition,
  GrandArchiveAnyCard,
  GrandArchiveCard,
} from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "./class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "./decisions.ts";

/** Explicit blank cost fixtures test printed thresholds independently of other card abilities. */
function costObject(
  kind: "reserve" | "memory",
  amount: number,
  type: "ALLY" | "ITEM" | "WEAPON" | "DOMAIN" | "PHANTASIA",
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const id = `entry-cost-${kind}-${amount}-${type}`;
  return {
    canonicalId: id,
    slug: id,
    definitionKind: "card",
    layout: {
      kind: "single-faced",
      face: {
        id: `${id}:face:default`,
        catalogId: id,
        name: id,
        cost: { kind, amount },
        typeLine: {
          supertypes: kind === "memory" ? ["REGALIA"] : [],
          types: [type],
          classes: ["CLERIC"],
          subtypes: [],
        },
        elements: ["NORM"],
        stats:
          type === "ALLY"
            ? { power: 1, life: 4 }
            : type === "WEAPON"
              ? { power: 1, durability: 2 }
              : type === "DOMAIN"
                ? { durability: 6 }
                : {},
        rulesText: "",
        abilities: [],
      },
    },
  };
}
export function proveEntryCostDestruction(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  cost: number,
  reserveMax: number,
  memoryMax: number,
) {
  for (const actor of ["p1", "p2"])
    for (const own of [false, true])
      for (const kind of ["reserve", "memory"] as const)
        for (const type of kind === "memory"
          ? (["ITEM", "WEAPON"] as const)
          : (["ALLY", "ITEM", "DOMAIN", "PHANTASIA"] as const))
          for (const amount of [
            ...new Set([
              0,
              kind === "reserve" ? reserveMax : memoryMax,
              (kind === "reserve" ? reserveMax : memoryMax) + 1,
            ]),
          ])
            it(`${actor}: own=${own}, ${kind} cost=${amount}, ${type}`, () => {
              const other = actor === "p1" ? "p2" : "p1";
              const targetCard = costObject(kind, amount, type);
              const champion = enableAllTestElements(
                createClassBonusTestChampion(card, false, "activation-discount"),
              );
              let game = GrandArchiveTestEngine.startFixture({
                playerOne: {
                  id: actor,
                  champion,
                  zones: {
                    field: [targetCard],
                    graveyard: [targetCard],
                    hand: [card, ...Array.from({ length: cost }, () => woodlandSquirrels)],
                  },
                },
                playerTwo: {
                  id: other,
                  champion,
                  zones: { field: [targetCard], graveyard: [targetCard] },
                },
              });
              const p = game.player(actor),
                q = game.player(other);
              const target = (own ? p : q).card(targetCard, { zone: "field" }).objectId;
              const untouched = (own ? q : p).card(targetCard, { zone: "field" }).objectId;
              const source = p.card(card).objectId;
              p.activate(card, {
                reservePayment: p
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              });
              p.pass();
              q.pass();
              expect(game.state.decision).toMatchObject({
                kind: "announce-triggered-ability",
                playerId: actor,
              });
              const eligible = amount <= (kind === "reserve" ? reserveMax : memoryMax);
              for (const ids of [
                [],
                [p.card(champion).objectId],
                [q.card(champion).objectId],
                [p.card(targetCard, { zone: "graveyard" }).objectId],
                [target, target],
                ...(!eligible ? [[target]] : []),
              ]) {
                const before = game.state;
                expect(() =>
                  answerDecision(game, "announce-triggered-ability", {
                    targets: { "target-1": ids },
                  }),
                ).toThrow();
                expect(game.state).toEqual(before);
              }
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              answerDecision(game, "announce-triggered-ability", {
                targets: { "target-1": [eligible ? target : source] },
              });
              expect(game.state.objects[target]!.zone).toBe("field");
              passEffectsStack(game);
              expect(game.state.objects[target]!.zone).toBe(
                eligible ? (kind === "memory" ? "banishment" : "graveyard") : "field",
              );
              expect(game.state.objects[source]!.zone).toBe(eligible ? "field" : "graveyard");
              expect(game.state.objects[untouched]!.zone).toBe("field");
              expect(game.state.decision).toBeNull();
            });
}
