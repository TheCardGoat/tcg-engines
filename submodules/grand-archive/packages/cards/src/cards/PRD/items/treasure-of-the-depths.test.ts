import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { pureCytosynth } from "../allies/pure-cytosynth.ts";
import { treasureOfTheDepths } from "./treasure-of-the-depths.ts";

/** @covers 4Kxe6pSt6C-a1 @covers 4Kxe6pSt6C-a2 */
for (const actor of ["p1", "p2"])
  for (const waters of [2, 3, 4])
    it(`${actor}: ${waters} own Water cards drive Deluge and the draw threshold`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(treasureOfTheDepths, false, "activation-discount"),
      );
      const deck = Array.from({ length: 25 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [treasureOfTheDepths],
          hand: Array.from({ length: 6 }, () => woodlandSquirrels),
          graveyard: Array.from({ length: waters }, () => pureCytosynth),
          "main-deck": deck,
        },
      };
      const foe = {
        champion,
        zones: { graveyard: Array.from({ length: 4 }, () => pureCytosynth), "main-deck": deck },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(treasureOfTheDepths);
      const counters = () => game.state.objects[source.objectId]!.counters["named:refinement"] ?? 0;
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      for (let turn = 0; turn < 4; turn++) {
        expect(counters()).toBe(waters >= 3 ? Math.min(turn, 3) : 0);
        const before = structuredClone(game.state);
        if (counters() < 3) {
          expect(() =>
            p.activateAbility(source, "4Kxe6pSt6C-a2", { reservePayment: pay(3) }),
          ).toThrow();
          expect(game.state).toEqual(before);
        } else {
          for (const n of [2, 4])
            expect(() =>
              p.activateAbility(source, "4Kxe6pSt6C-a2", { reservePayment: pay(n) }),
            ).toThrow();
          expect(game.state).toEqual(before);
          const top = p.zone("main-deck")[0]!,
            ownMemory = p.zone("memory"),
            opponentMemory = q.zone("memory");
          p.activateAbility(source, "4Kxe6pSt6C-a2", { reservePayment: pay(3) });
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
          expect(p.zone("memory")).toHaveLength(ownMemory.length + 3);
          passEffectsStack(game);
          expect(p.zone("memory")).toHaveLength(ownMemory.length + 4);
          expect(p.zone("memory").map((c) => c.objectId)).toContain(top.objectId);
          expect(q.zone("memory")).toEqual(opponentMemory);
          expect(counters()).toBe(3);
          expect(() =>
            p.activateAbility(source, "4Kxe6pSt6C-a2", { reservePayment: pay(3) }),
          ).toThrow();
        }
        advanceToMain(game, actor, game.state.turn.number);
      }
      expect(counters()).toBe(waters >= 3 ? 3 : 0);
    });
