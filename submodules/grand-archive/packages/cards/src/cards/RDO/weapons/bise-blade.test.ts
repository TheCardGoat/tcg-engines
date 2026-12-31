import { describe } from "vitest";
import { biseBlade } from "./bise-blade.ts";

import { proveLineageEntrySummon } from "../../../testing/lineage-entry-summon.ts";
/** @covers aZzm2GEWEu-a1 */
describe("biseBlade champion entry bonus", () =>
  proveLineageEntrySummon(biseBlade, "Ciel", 1, { servant: true }));

import { expect, it } from "vitest";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { vacuousServant } from "../../DTR/tokens/vacuous-servant.ts";

function omenCostCard(cost: number): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const id = `bise-omen-cost-${cost}`;
  return {
    ...woodlandSquirrels,
    canonicalId: id,
    slug: id,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(woodlandSquirrels),
        id: `${id}:face:default`,
        catalogId: id,
        name: id,
        cost: { kind: "reserve", amount: cost },
      },
    },
  };
}

/** @covers aZzm2GEWEu-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const marked of [false, true])
      for (const costs of [[], [0], [0, 0], [0, 1, 2], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]])
        it(`${actor}: Ciel=${bonus}, omen counters=${marked}, reserve costs=${costs.join(",")}`, () => {
          const setup = entryConditionResponse("bise-omens", {
            kind: "add-counter",
            counter: "omen",
            amount: marked ? 1 : 0,
            subject: { kind: "each", collection: { zones: ["banishment"], player: "each-player" } },
          });
          const owner = {
            champion: lineageTestChampion(bonus ? "Ciel" : "Other", 0),
            zones: {
              field: [biseBlade],
              hand: [setup, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
              banishment: costs.map(omenCostCard),
              "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion: lineageTestChampion("Opponent", 0),
            zones: {
              banishment: [omenCostCard(7)],
              "main-deck": Array.from({ length: 5 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [vacuousServant],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(biseBlade).objectId;
          p.activate(setup);
          passEffectsStack(game);
          const cost = Math.max(0, 6 - (marked ? new Set(costs).size : 0));
          const payment = p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const before = structuredClone(game.state);
          for (const amount of [cost - 1, cost + 1].filter((n) => n >= 0)) {
            expect(() =>
              p.activateAbility(biseBlade, "aZzm2GEWEu-a2", {
                reservePayment: payment.slice(0, amount),
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
          }
          if (!bonus) {
            expect(() =>
              p.activateAbility(biseBlade, "aZzm2GEWEu-a2", {
                reservePayment: payment.slice(0, cost),
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(biseBlade, "aZzm2GEWEu-a2", { reservePayment: payment.slice(0, cost) });
          expect(game.state.objects[source]?.zone).toBe("field");
          expect(game.state.zones[p.id].memory).toHaveLength(cost);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          expect(game.state.objects[source]?.zone).toBe("banishment");
          expect(game.player(actor).cards(vacuousServant)).toHaveLength(0);
          game = restoreImbuedEntry(game);
          advanceToMain(game, q.id, -1, true);
          expect(game.state.objects[source]?.zone).toBe("field");
          expect(game.state.objects[source]?.ownerId).toBe(p.id);
          expect(game.state.objects[source]?.controllerId).toBe(p.id);
          expect(game.player(actor).cards(vacuousServant, { zone: "field" })).toHaveLength(1);
          expect(game.state.zones[q.id].banishment).toHaveLength(1);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });
