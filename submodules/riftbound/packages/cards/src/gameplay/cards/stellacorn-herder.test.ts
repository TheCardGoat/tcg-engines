import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const herder = "sfd-048-221";
const card = "ogn-219-298";

describe("Stellacorn Herder", () => {
  it("draws when it moves to a battlefield", () => {
    const game = new RiftboundTestEngine({ p1: { deck: [card], board: [{ cardId: herder }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    const source = game.id("p1", herder, "board");
    const top = game.id("p1", card, "deck");
    game.playerOne.move([source], "battlefield:0");
    game.resolveChain();
    expect(game.state.cards[source].location).toBe("battlefield:0");
    expect(game.state.cards[top].zone).toBe("hand");
  });
});
