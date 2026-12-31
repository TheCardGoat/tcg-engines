import { describe, expect, it } from "vitest";

import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { windmillEngineer } from "./windmill-engineer.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import {
  destroyEntrySource,
  imbuedEntryFixture,
  resolveEntryTop,
  restoreImbuedEntry,
} from "../../../testing/imbued-entry.ts";

/** @covers fz1nr5a3pm-a1 */
describe("Windmill Engineer — Imbue keyword", () => {
  proveImbueKeyword({
    card: windmillEngineer,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers fz1nr5a3pm-a2 */
describe("Windmill Engineer — imbued entry draw into memory", () => {
  for (const payment of ["matching", "below-threshold", "unrevealed"] as const)
    for (const departed of [false, true])
      it(`draws one into the controller's memory only on resolution: ${payment}, departed=${departed}`, () => {
        const { game, source } = imbuedEntryFixture(windmillEngineer, 2, payment);
        const p = game.player("player-one"),
          q = game.player("player-two");
        const deck = p.zone("main-deck"),
          memory = p.zone("memory"),
          hand = p.zone("hand"),
          otherDeck = q.zone("main-deck");
        resolveEntryTop(game);
        expect(game.state.objects[source.objectId]?.zone).toBe("field");
        expect(game.state.stack).toHaveLength(1);
        expect(game.state.decision).toBeNull();
        if (departed) destroyEntrySource(game, source.objectId);
        expect(p.zone("main-deck")).toEqual(deck);
        expect(p.zone("memory")).toEqual(memory);
        for (const branch of [game, restoreImbuedEntry(game)]) {
          passEffectsStack(branch);
          const draw = payment === "matching" ? 1 : 0;
          expect(branch.player(p.id).zone("main-deck")).toEqual(deck.slice(draw));
          expect(branch.player(p.id).zone("memory")).toEqual([...memory, ...deck.slice(0, draw)]);
          expect(branch.player(p.id).zone("hand")).toEqual(hand);
          expect(branch.player(q.id).zone("main-deck")).toEqual(otherDeck);
          expect(branch.state.stack).toHaveLength(0);
          expect(branch.state.decision).toBeNull();
        }
      });

  for (const payment of ["matching", "below-threshold", "unrevealed"] as const)
    it(`only loses for an empty-deck draw when the entry effect is enabled: ${payment}`, () => {
      const { game } = imbuedEntryFixture(windmillEngineer, 2, payment, 0);
      const p = game.player("player-one");
      resolveEntryTop(game);
      expect(game.state.players[p.id]?.lost).toBe(false);
      passEffectsStack(game);
      expect(game.state.players[p.id]?.lost).toBe(payment === "matching");
      expect(p.zone("memory")).toHaveLength(2);
    });
});
