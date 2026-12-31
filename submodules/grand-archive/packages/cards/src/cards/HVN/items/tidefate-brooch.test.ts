import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { tidefateBrooch } from "./tidefate-brooch.ts";

// Synthetic objects isolate the two subtypes and their overlap.
function fixtureObject(
  name: string,
  subtypes: ("FATESTONE" | "FATEBOUND")[],
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const id = `brooch-${name}`;
  return {
    ...woodlandSquirrels,
    canonicalId: id,
    slug: id,
    layout: {
      kind: "single-faced" as const,
      face: {
        ...requireSingleFace(woodlandSquirrels),
        id: `${id}:face:default` as const,
        catalogId: id,
        name: id,
        typeLine: { supertypes: [], types: ["ALLY" as const], classes: ["TAMER"], subtypes },
        rulesText: "",
        abilities: [],
      },
    },
  };
}
const stone = fixtureObject("stone", ["FATESTONE"]),
  bound = fixtureObject("bound", ["FATEBOUND"]),
  both = fixtureObject("both", ["FATESTONE", "FATEBOUND"]);

/** @covers vubaywkr69-a1 @covers vubaywkr69-a2 */
for (const actor of ["p1", "p2"])
  for (const n of [0, 9, 10, 11])
    for (const deckSize of [4, 12])
      it(`${actor}: ${n} qualifying objects and ${deckSize} cards to mill`, () => {
        const champion = createClassBonusTestChampion(tidefateBrooch, false, "activation-discount");
        const cards = Array.from({ length: n }, (_, i) => [stone, bound, both][i % 3]!);
        const owner = {
          champion,
          zones: {
            field: [tidefateBrooch, ...cards, woodlandSquirrels],
            hand: [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
            "main-deck": Array.from({ length: deckSize + 1 }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: {
            field: Array.from({ length: 11 }, () => stone),
            "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
          },
        };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(tidefateBrooch);
        const pay = (count: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, count)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        expect(() =>
          p.activateAbility(source, "vubaywkr69-a2", { reservePayment: pay(3) }),
        ).toThrow();
        advanceToMain(game, actor, game.state.turn.number);
        expect(game.state.objects[source.objectId]!.counters["named:refinement"] ?? 0).toBe(n);
        const before = structuredClone(game.state);
        if (n < 10) {
          expect(() =>
            p.activateAbility(source, "vubaywkr69-a2", { reservePayment: pay(3) }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        for (const count of [2, 4]) {
          expect(() =>
            p.activateAbility(source, "vubaywkr69-a2", { reservePayment: pay(count) }),
          ).toThrow();
          expect(game.state).toEqual(before);
        }
        const top = p.zone("main-deck").slice(0, 10),
          priorGraveyard = p.zone("graveyard"),
          enemyDeck = q.zone("main-deck");
        p.activateAbility(source, "vubaywkr69-a2", { reservePayment: pay(3) });
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        passEffectsStack(game);
        expect(p.zone("graveyard").map((c) => c.objectId)).toEqual([
          ...priorGraveyard.map((c) => c.objectId),
          ...top.map((c) => c.objectId),
        ]);
        expect(p.zone("main-deck")).toHaveLength(Math.max(0, deckSize - 10));
        expect(q.zone("main-deck")).toEqual(enemyDeck);
      });
