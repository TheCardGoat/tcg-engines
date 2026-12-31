import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Bewitching Spirit", () => {
  it("makes the chosen player discard when played", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["unl-121-219"], board: resources() }, p2: { hand: ["ogn-219-298"] } },
      fields,
    );
    const discarded = game.id("p2", "ogn-219-298", "hand");
    play(game, "unl-121-219");
    game.playerOne.chooseTargets([["p2"]]);
    settle(game);
    game.playerTwo.chooseCards([discarded]);
    settle(game);
    expect(game.state.cards[discarded].zone).toBe("trash");
  });
});
