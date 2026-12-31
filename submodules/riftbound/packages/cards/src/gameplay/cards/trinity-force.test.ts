import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, settle, equip } from "../testing/equipment-triggers.ts";

describe("Trinity Force", () => {
  it("Trinity Force scores a separate point after holding, including the winning point", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          points: 6,
          board: [
            ...resources(),
            { cardId: "sfd-115-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      fields,
    );
    equip(game, game.id("p1", "sfd-115-221"), game.id("p1", "ogn-219-298", "board"));
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    expect(game.state.players.p1.points).toBe(7);
    expect(game.state.winner).toBeUndefined();
    settle(game);
    expect(game.state.players.p1.points).toBe(8);
    expect(game.state.winner).toBe("p1");
  });
});
