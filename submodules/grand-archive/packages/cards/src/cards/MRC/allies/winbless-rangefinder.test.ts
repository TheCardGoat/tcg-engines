import { describe } from "vitest";

import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { winblessRangefinder } from "./winbless-rangefinder.ts";

/** @covers uyv3fpvw2i-a2 */
describe("Winbless Rangefinder — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: winblessRangefinder });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { automatedGardener } from "../../ALC/allies/automated-gardener.ts";

/** @covers uyv3fpvw2i-a1 */
for (const actor of ["p1", "p2"])
  for (const targetKind of ["automaton", "ally", "champion"] as const)
    it(`${actor}: entry targets ${targetKind}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(winblessRangefinder, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [automatedGardener, giantTortoise],
          hand: [winblessRangefinder, woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = { champion, zones: { field: [automatedGardener] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(winblessRangefinder);
      const target = p.card(
        targetKind === "automaton"
          ? automatedGardener
          : targetKind === "ally"
            ? giantTortoise
            : champion,
      );
      p.activate(source, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.decision?.kind).toBe("announce-triggered-ability");
      const before = structuredClone(game.state);
      for (const bad of [source, q.card(automatedGardener)]) {
        expect(() =>
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-1": [bad.objectId] },
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-1": [target.objectId] },
      });
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]!.states.has("distant")).toBe(true);
      expect(game.state.objects[target.objectId]!.counters.buff ?? 0).toBe(
        targetKind === "automaton" ? 1 : 0,
      );
      expect(game.state.objects[q.card(automatedGardener).objectId]!.counters.buff ?? 0).toBe(0);
    });
