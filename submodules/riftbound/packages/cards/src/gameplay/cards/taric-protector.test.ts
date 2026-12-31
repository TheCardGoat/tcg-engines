import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { expectTankAssignment } from "../testing/keywords.ts";

describe("Taric, Protector", () => {
  it("requires combat damage to be assigned to him first", () =>
    expectTankAssignment("ogn-074-298"));
  it("grants other local allies Shield while defending and keeps his own Shield", () => {
    const card = "ogn-074-298",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: enemy }] },
        p2: {
          board: [
            { cardId: card, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const taric = game.id("p2", card),
      ally = game.id("p2", unit),
      taricBefore = might(game.state, game.state.cards[taric]),
      allyBefore = might(game.state, game.state.cards[ally]);
    game.playerOne.move([game.id("p1", enemy)], "battlefield:0");
    expect(might(game.state, game.state.cards[taric])).toBe(taricBefore + 1);
    expect(might(game.state, game.state.cards[ally])).toBe(allyBefore + 1);
  });
});
