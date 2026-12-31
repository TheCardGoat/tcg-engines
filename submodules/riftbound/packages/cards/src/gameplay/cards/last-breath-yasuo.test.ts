import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/linked-effects.ts";

describe("Last Breath", () => {
  it("Last Breath readies its source and deals unit damage without Annie's spell/ability bonus", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-260-298"],
          board: [
            ...resources(),
            { cardId: "ogs-001-024" },
            { cardId: "ogn-219-298", ready: false },
          ],
        },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-088-298");
    fund(game, "ogn-260-298");
    game.playerOne.play(game.id("p1", "ogn-260-298"), { targets: [[unit], [enemy]] });
    game.resolveChain();
    expect(game.state.cards[unit].ready).toBe(true);
    expect(game.state.cards[enemy].damage).toBe(4);
    expect(
      game.state.events.find((event) => event.type === "damage" && event.card === enemy)?.source,
    ).toBe(unit);
  });
});
