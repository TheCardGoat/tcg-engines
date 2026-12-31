import { describe } from "vitest";

import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { woolBrook } from "./wool-brook.ts";

/** @covers lcCGyyNGuM-a2 */
describe("Wool Brook — entry draw", () => {
  proveOnEnterDraw({
    card: woolBrook,
    abilityId: "lcCGyyNGuM-a2",
    cost: { kind: "reserve", amount: 4 },
    destination: "memory",
  });
});

import { proveSelfEntryCounters } from "../../../testing/self-entry-counters.ts";

/** @covers lcCGyyNGuM-a1 */
describe("woolBrook — entry counters", () => {
  proveSelfEntryCounters(woolBrook, "named:refinement", 1);
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers lcCGyyNGuM-a3 */
for (const actor of ["p1", "p2"])
  for (const deckSize of [1, 2])
    it(`${actor}: removes the refinement counter and draws with ${deckSize - 1} cards left`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(woolBrook, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          hand: [woolBrook, ...Array.from({ length: 16 }, () => woodlandSquirrels)],
          "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
        },
      };
      const foe = { champion, zones: { field: [woolBrook], "main-deck": [woodlandSquirrels] } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(woolBrook, { zone: "hand" });
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      p.activate(source, { reservePayment: pay(4) });
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.counters["named:refinement"]).toBe(1);
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "lcCGyyNGuM-a3", { reservePayment: pay(5) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      const top = p.zone("main-deck")[0];
      p.activateAbility(source, "lcCGyyNGuM-a3", { reservePayment: pay(6) });
      expect(game.state.objects[source.objectId]!.counters["named:refinement"] ?? 0).toBe(0);
      expect(
        game.state.objects[q.card(woolBrook).objectId]!.counters["named:refinement"] ?? 0,
      ).toBe(0);
      expect(p.zone("memory")).toHaveLength(11);
      game = restoreImbuedEntry(game);
      passEffectsStack(game);
      expect(game.state.players[game.player(actor).id]!.lost).toBe(deckSize === 1);
      if (top) expect(game.state.objects[top.objectId]!.zone).toBe("memory");
      if (deckSize === 2) {
        const after = structuredClone(game.state);
        expect(() =>
          game.player(actor).activateAbility(source, "lcCGyyNGuM-a3", {
            reservePayment: game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 6)
              .map((card) => ({ kind: "card" as const, cardId: card.objectId })),
          }),
        ).toThrow();
        expect(game.state).toEqual(after);
      }
    });
