import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

describe("Iron Ballista", () => {
  it("enters exhausted, then exhausts to damage a battlefield unit", () => {
    const gear = "ogn-017-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [gear], board: Array.from({ length: 3 }, () => ({ cardId: "ogn-007-298" })) },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = game.id("p1", gear, "hand");
    const target = game
      .ids("p2", unit, "board")
      .find((x) => game.state.cards[x].location === "battlefield:0")!;
    const base = game.ids("p2", unit, "board").find((x) => x !== target)!;
    game.energy("p1", 3);
    game.playerOne.play(id);
    game.resolveChain();
    expect(game.state.cards[id].ready).toBe(false);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [[target]] });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0, targets: [[base]] });
    game.playerOne.activate(id, 0, { targets: [[target]] });
    game.resolveChain();
    expect(game.state.cards[target].damage).toBe(2);
    expect(game.state.cards[id].ready).toBe(false);
  });
});
