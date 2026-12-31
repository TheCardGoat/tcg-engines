import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, runeIds, resources, fund } from "../testing/linked-effects.ts";

describe("Hidden Blade", () => {
  it("can be hidden and revealed during an opponent's turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-213-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: {
          hand: ["ogn-058-298"],
          board: [...resources(), { cardId: "ogn-052-298", location: "battlefield:1" }],
        },
      },
      fields,
    );
    const blade = game.id("p1", "ogn-213-298", "hand");
    const target = game.id("p1", "ogn-219-298", "board");
    game.power("p1", runeIds.order, 1);
    game.playerOne.hide(blade, "battlefield:0");
    game.playerOne.endTurn();
    fund(game, "ogn-058-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-058-298", "hand"), { targets: [[target]] });
    if (game.state.priority !== "p1") game.pass();
    game.playerOne.play(blade, { targets: [[target]] });
    game.resolveChain();
    expect(game.state.cards[target].zone).toBe("trash");
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
  it("Hidden Blade remembers the killed unit's controller for its linked draw", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-213-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-052-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-052-298");
    fund(game, "ogn-213-298");
    game.playerOne.play(game.id("p1", "ogn-213-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.state.cards[unit].zone).toBe("trash");
    expect(game.state.players.p2.hand).toHaveLength(2);
    expect(game.state.players.p1.hand).toHaveLength(0);
  });
  it.each(["ogs-020-024", "ogn-104-298"])(
    "Hidden Blade distinguishes a replaced kill from mistargeting (%s)",
    (reaction) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-213-298"], board: resources() },
          p2: {
            hand: [reaction],
            board: [...resources(), { cardId: "ogn-052-298", location: "battlefield:0" }],
          },
        },
        fields,
      );
      const unit = game.id("p2", "ogn-052-298");
      fund(game, "ogn-213-298");
      game.playerOne.play(game.id("p1", "ogn-213-298"), { targets: [[unit]] });
      game.pass();
      fund(game, reaction, "p2");
      game.playerTwo.play(game.id("p2", reaction), { targets: [[unit]] });
      game.resolveChain();
      expect(game.state.players.p2.hand).toHaveLength(reaction === "ogs-020-024" ? 2 : 1);
      expect(game.state.cards[unit].zone).toBe(reaction === "ogs-020-024" ? "board" : "hand");
    },
  );
});
