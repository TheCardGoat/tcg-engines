import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { resources, play, settle } from "../testing/triggers.ts";
describe("Trifarian War Camp", () => {
  it("gives a unit one Might while it is at the battlefield", () => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-168-298"], board: [...resources(), { cardId: unit }] } },
      ["ogn-294-298", "ogn-278-298"],
    );
    const target = game.id("p1", unit, "board"),
      before = might(game.state, game.state.cards[target]);
    game.playerOne.move([target], "battlefield:0");
    expect(might(game.state, game.state.cards[target])).toBe(before + 1);
    game.pass();
    game.pass();
    play(game, "ogn-168-298", [[target]]);
    settle(game);
    expect(game.state.cards[target].location).toBe("p1:base");
    expect(might(game.state, game.state.cards[target])).toBe(before);
  });
});
