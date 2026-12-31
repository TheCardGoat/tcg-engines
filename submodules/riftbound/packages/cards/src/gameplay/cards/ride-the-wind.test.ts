import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund } from "../testing/movement.ts";

describe("Ride the Wind", () => {
  it("Ride the Wind moves an exhausted unit between battlefields without Ganking, then readies it", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298", ready: false, location: "battlefield:0" },
          ],
        },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const card = game.id("p1", "ogn-173-298"),
      unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-173-298");
    game.playerOne.play(card, { targets: [[unit]], destinations: ["battlefield:1"] });
    game.resolveChain();
    expect(game.state.cards[unit]).toMatchObject({ location: "battlefield:1", ready: true });
    expect(game.state.showdown).toMatchObject({ location: "battlefield:1", attacker: "p1" });
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
});
