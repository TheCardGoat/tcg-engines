import { expect } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

export function expectGankingMovement(cardId: string, xp = 0): void {
  const ordinary = "ogn-219-298";
  const game = new RiftboundTestEngine(
    {
      p1: {
        xp,
        board: [
          { cardId, location: "battlefield:0" },
          { cardId: ordinary, location: "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const ganker = game.id("p1", cardId, "board");
  const normal = game.id("p1", ordinary, "board");
  game.playerOne.expectFailure({ type: "move", cards: [normal], destination: "battlefield:1" });
  game.playerOne.move([ganker], "battlefield:1");
  expect(game.state.cards[ganker].location).toBe("battlefield:1");
  expect(game.state.cards[normal].location).toBe("battlefield:0");
}
