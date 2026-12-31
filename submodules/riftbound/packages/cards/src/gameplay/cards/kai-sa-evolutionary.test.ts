import { expectGankingMovement } from "../testing/ganking.ts";
import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  keyword,
} from "../../../../engine/src/index.ts";

import {
  fields,
  runeIds,
  resources,
  settle,
  kaisa,
  ray,
  conquer,
  select,
} from "../testing/kaisa-evolutionary.ts";

describe("Kai Sa, Evolutionary", () => {
  it("moves between battlefields with Ganking", () => expectGankingMovement("ogn-112-298"));
  it.each([kaisa, "ogn-112a-298"])(
    "%s targets using points after conquest and pays Power but no Energy",
    (cardId) => {
      const game = new RiftboundTestEngine(
        {
          p1: { points: 1, trash: [ray], board: [...resources(), { cardId }] },
          p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:1" }] },
        },
        fields,
      );
      const source = game.id("p1", cardId),
        enemy = game.id("p2", "ogn-219-298");
      expect(keyword(game.state, game.state.cards[source], "ganking")).toBe(1);
      conquer(game, [source]);
      expect(game.state.players.p1.points).toBe(2);
      const spell = select(game, ray);
      expect(game.state.prompt).toMatchObject({
        type: "finalizePlay",
        pending: { card: spell, recycleAfter: true, ignoreCost: "energy" },
      });
      expect(projectGame(game.state, "p2").pendingPlays[0]).toMatchObject({ recycleAfter: true });
      expect(game.state.cards[spell].recycleOnChainExit).toBeUndefined();
      const action = { type: "play" as const, card: spell, targets: [[enemy]] };
      game.playerOne.expectFailure(action);
      game.power("p1", runeIds.fury, 1);
      expect(applyAction(game.state, "p1", { type: "cancelPlay" }).ok).toBe(true);
      game.act("p1", action);
      expect(game.state.players.p1.energy).toBe(0);
      expect(game.state.players.p1.power.fury).toBe(0);
      expect(game.state.cards[spell]).toMatchObject({ zone: "chain", recycleOnChainExit: "p1" });
      settle(game);
      expect(game.state.cards[enemy].damage).toBe(3);
      expect(game.state.cards[spell].zone).toBe("deck");
      expect(game.state.players.p1.deck.at(-1)).toBe(spell);
      expect(game.state.cards[spell].recycleOnChainExit).toBeUndefined();
      expect(
        game.state.events.filter((e) => e.type === "recycled" && e.card === spell),
      ).toHaveLength(1);
    },
  );
});
