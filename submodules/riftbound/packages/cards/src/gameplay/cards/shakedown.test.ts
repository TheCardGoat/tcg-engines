import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/choices.ts";

describe("Shakedown", () => {
  it.each([0, 1])("Shakedown gives the target's controller choice %i", (option) => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-033-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-049-298");
    fund(game, "ogn-033-298");
    game.playerOne.play(game.id("p1", "ogn-033-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    game.playerOne.expectFailure({ type: "chooseOption", option });
    game.playerTwo.expectFailure({ type: "chooseOption", option: 2 });
    game.playerTwo.expectFailure({ type: "endTurn" });
    expect([...suggestedActions(game.state, "p2")]).toEqual([
      { type: "chooseOption", option: 0 },
      { type: "chooseOption", option: 1 },
    ]);
    game.playerTwo.chooseOption(option);
    expect(game.state.cards[unit].zone).toBe(option === 0 ? "board" : "trash");
    expect(game.state.players.p1.hand).toHaveLength(option === 0 ? 2 : 0);
    expect(game.state.prompt).toBeUndefined();
  });
  it("Shakedown does not offer its linked choice when its target has left the board", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-033-298"], board: resources() },
        p2: {
          hand: ["ogn-169-298"],
          board: [...resources(), { cardId: "ogn-052-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-052-298");
    fund(game, "ogn-033-298");
    game.playerOne.play(game.id("p1", "ogn-033-298"), { targets: [[unit]] });
    game.pass();
    fund(game, "ogn-169-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-169-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.state.cards[unit].zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.hand).toHaveLength(0);
  });
});
