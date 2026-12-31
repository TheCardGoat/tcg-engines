import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { wornDiary } from "./worn-diary.ts";

/** @covers gmuesdu6o6-a1 */
/** @covers gmuesdu6o6-a2 */
for (const actor of ["p1", "p2"])
  for (const memorySize of [0, 9, 10, 11])
    it(`${actor}: ${memorySize} own memory cards determine the page threshold`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(wornDiary, false, "activation-discount"),
      );
      const deck = Array.from({ length: 6 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [wornDiary],
          memory: Array.from({ length: memorySize }, () => woodlandSquirrels),
          "main-deck": deck,
        },
      };
      const foe = {
        champion,
        zones: { memory: Array.from({ length: 11 }, () => woodlandSquirrels), "main-deck": deck },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(wornDiary),
        ownMemory = p.zone("memory"),
        otherMemory = q.zone("memory");
      p.activateAbility(source, "gmuesdu6o6-a1");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.counters["named:page"] ?? 0).toBe(memorySize);
      expect(p.zone("memory")).toEqual(ownMemory);
      expect(q.zone("memory")).toEqual(otherMemory);
      const rested = structuredClone(game.state);
      expect(() => p.activateAbility(source, "gmuesdu6o6-a2")).toThrow();
      expect(game.state).toEqual(rested);
      advanceToMain(game, actor, game.state.turn.number);
      const before = structuredClone(game.state),
        deckBefore = p.zone("main-deck"),
        handBefore = p.zone("hand"),
        opponentMemoryBefore = q.zone("memory");
      if (memorySize < 10) {
        expect(() => p.activateAbility(source, "gmuesdu6o6-a2")).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      p.activateAbility(source, "gmuesdu6o6-a2");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(p.zone("main-deck")).toEqual(deckBefore);
      passEffectsStack(game);
      expect(p.zone("main-deck")).toEqual(deckBefore.slice(1));
      expect(p.zone("hand")).toEqual([...handBefore, deckBefore[0]!]);
      expect(q.zone("memory")).toEqual(opponentMemoryBefore);
    });
