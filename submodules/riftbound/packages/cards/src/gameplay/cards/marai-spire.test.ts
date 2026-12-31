import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";

import { fields, resources, settle, portal } from "../testing/repeat.ts";

describe("Marai Spire", () => {
  it("Marai Spire reduces each paid Repeat cost without reducing the base cost", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["sfd-003-221"],
          board: [
            ...resources(),
            { cardId: "sfd-078-221" },
            { cardId: "ogn-219-298", location: "battlefield:0" },
          ],
        },
      },
      ["sfd-211-221", fields[1]],
    );
    portal(game, game.id("p1", "sfd-078-221"));
    game.energy("p1", 1);
    const unit = game.id("p1", "ogn-219-298", "board");
    game.playerOne.play(game.id("p1", "sfd-003-221"), {
      repeat: [0, 1],
      targets: [[unit], [unit], [unit]],
    });
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(keyword(game.state, game.state.cards[unit], "assault")).toBe(6);
  });
});
