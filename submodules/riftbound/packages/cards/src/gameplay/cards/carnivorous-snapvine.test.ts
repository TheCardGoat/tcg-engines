import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/linked-effects.ts";

describe("Carnivorous Snapvine", () => {
  it("Carnivorous Snapvine and its chosen enemy deal their current Might simultaneously", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-149-298"], board: [...resources(), { cardId: "ogs-001-024" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const target = game.id("p2", "ogn-088-298"),
      vine = game.id("p1", "ogn-149-298");
    fund(game, "ogn-149-298");
    game.playerOne.play(vine);
    game.playerOne.chooseTargets([[target]]);
    const amount = might(game.state, game.state.cards[vine]);
    game.resolveChain();
    expect(game.state.cards[vine].zone).toBe("trash");
    expect(game.state.cards[target].damage).toBe(amount);
    expect(game.state.events.filter((event) => event.type === "damage")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ card: vine, source: target, amount: 8 }),
        expect.objectContaining({ card: target, source: vine, amount }),
      ]),
    );
  });
});
