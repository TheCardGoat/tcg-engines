import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { babySlime } from "../tokens/baby-slime.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grandArchiveTestFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { describe, expect, it } from "vitest";
import { fabricatorSlime } from "./fabricator-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers rpELNyrSrM-a1 */
describe("Fabricator Slime Pride", () => {
  provePrideAlly({ card: fabricatorSlime, power: 1, pride: 3, reserveCost: 2 });
});

/** @covers rpELNyrSrM-a2 */
describe("Fabricator Slime obedience and entry", () => {
  for (const level of [2, 3])
    it(`keeps its entry buff but requires Pride for its activated ability, level=${level}`, () => {
      const base = enableAllTestElements(
        createClassBonusTestChampion(fabricatorSlime, true, "activation-discount"),
      );
      const champion = base;
      const lineage = Array.from({ length: level }, (_, index) => {
        const card = enableAllTestElements(lineageTestChampion("Fabricator", index + 1));
        const face = grandArchiveTestFace(card);
        return {
          ...card,
          layout: {
            kind: "single-faced" as const,
            face: { ...face, typeLine: grandArchiveTestFace(base).typeLine },
          },
        };
      });
      const game = GrandArchiveTestEngine.startFixture({
        definitions: [babySlime],
        playerOne: {
          champion,
          lineage,
          zones: {
            hand: [fabricatorSlime, woodlandSquirrels, woodlandSquirrels],
            "main-deck": [woodlandSquirrels, woodlandSquirrels],
          },
        },
        playerTwo: { champion, zones: { "main-deck": [woodlandSquirrels, woodlandSquirrels] } },
      });
      const p = game.player("player-one"),
        source = p.card(fabricatorSlime);
      p.activate(source, {
        reservePayment: p
          .cards(woodlandSquirrels)
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.counters.buff).toBe(1);
      advanceToMain(game, p.id, game.state.turn.number);
      if (level < 3) {
        const before = game.state;
        expect(() => p.activateAbility(source, "rpELNyrSrM-a3")).toThrow(/disobedient ally/i);
        expect(game.state).toEqual(before);
        expect(p.cards(babySlime)).toHaveLength(0);
      } else {
        p.activateAbility(source, "rpELNyrSrM-a3");
        passEffectsStack(game);
        expect(p.cards(babySlime, { zone: "field" })).toHaveLength(1);
      }
    });
});

import { grantTestChampionLevel } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

/** @covers rpELNyrSrM-a3 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const count of [0, 1, 2, 3, 4, 8])
      for (const route of ["normal", "rested", "response"] as const)
        it(`${actor}: class=${bonus}, buffs=${count}, ${route}`, () => {
          const champion = enableAllTestElements(
            grantTestChampionLevel(
              createClassBonusTestChampion(fabricatorSlime, bonus, "activation-discount"),
              3,
            ),
          );
          const subject = {
            kind: "each" as const,
            collection: {
              zones: ["field" as const],
              player: "controller" as const,
              filter: { kind: "name" as const, value: "Fabricator Slime" },
            },
          };
          const add = entryConditionResponse(`fabricator-add-${count}`, {
            kind: "add-counter",
            subject,
            counter: "buff",
            amount: count,
          });
          const response = entryConditionResponse("fabricator-response", {
            kind: "add-counter",
            subject,
            counter: "buff",
            amount: 2,
          });
          const rest = entryConditionResponse("fabricator-rest", { kind: "rest", subject });
          const owner = {
            champion,
            zones: {
              field: [fabricatorSlime],
              hand: [add, response, rest],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [fabricatorSlime],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            definitions: [babySlime],
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            source = p.card(fabricatorSlime);
          expect(game.state.objects[source.objectId]!.counters.buff ?? 0).toBe(0);
          if (count) {
            p.activate(add);
            passEffectsStack(game);
          }
          if (route === "rested") {
            p.activate(rest);
            passEffectsStack(game);
          }
          const before = structuredClone(game.state);
          if (!bonus || route === "rested") {
            expect(() => p.activateAbility(source, "rpELNyrSrM-a3")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(source, "rpELNyrSrM-a3");
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          expect(p.cards(babySlime)).toHaveLength(0);
          const paid = structuredClone(game.state);
          expect(() => p.activateAbility(source, "rpELNyrSrM-a3")).toThrow();
          expect(game.state).toEqual(paid);
          if (route === "response") p.activate(response);
          game = restoreImbuedEntry(game);
          passEffectsStack(game);
          const effective = count + (route === "response" ? 2 : 0),
            expected = Math.min(3, effective);
          expect(game.player(actor).cards(babySlime, { zone: "field" })).toHaveLength(expected);
          expect(game.state.objects[source.objectId]!.counters.buff ?? 0).toBe(effective);
          expect(game.player(q.id).cards(babySlime)).toHaveLength(0);
          for (const token of game.player(actor).cards(babySlime)) {
            expect(game.state.objects[token.objectId]!.controllerId).toBe(p.id);
            expect(game.state.objects[token.objectId]!.states.has("rested")).toBe(false);
          }
          game = restoreImbuedEntry(game);
          expect(game.player(actor).cards(babySlime, { zone: "field" })).toHaveLength(expected);
          advanceToMain(game, p.id, game.state.turn.number);
          game.player(actor).activateAbility(source, "rpELNyrSrM-a3");
          passEffectsStack(game);
          expect(game.player(actor).cards(babySlime, { zone: "field" })).toHaveLength(expected * 2);
          expect(game.state.objects[source.objectId]!.counters.buff ?? 0).toBe(effective);
          expect(game.state.stack).toHaveLength(0);
        });
