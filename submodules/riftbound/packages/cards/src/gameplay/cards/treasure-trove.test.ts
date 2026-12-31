import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, settle } from "../testing/gear-departures.ts";
const troveId = "ogn-186-298";

describe("Treasure Trove", () => {
  it.each(["p1", "p2"] as const)(
    "Treasure Trove's paid ability draws and channels for its controller (owner: %s)",
    (owner) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [...resources(), { cardId: troveId, owner }], runeDeck: [runeIds.order] },
          p2: { runeDeck: [runeIds.body] },
        },
        fields,
      );
      const trove = game.id("p1", troveId),
        rune = game.id("p1", runeIds.order, "runeDeck");
      game.power("p1", runeIds.chaos, 1);
      game.playerOne.activate(trove, 0);
      expect(game.state.cards[trove]).toMatchObject({ zone: "board", ready: false });
      expect(game.state.players.p1.hand).toHaveLength(0);
      settle(game);
      expect(game.state.cards[trove]).toMatchObject({ zone: "trash", owner, controller: owner });
      expect(game.state.players[owner].trash).toContain(trove);
      expect(game.state.players.p1.hand).toHaveLength(1);
      expect(game.state.players.p2.hand).toHaveLength(0);
      expect(game.state.cards[rune]).toMatchObject({
        zone: "board",
        ready: false,
        controller: "p1",
      });
      expect(game.state.players.p2.runeDeck).toHaveLength(1);
      expect(game.state.players.p1.power.chaos).toBe(0);
    },
  );
});
