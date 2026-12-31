import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Sprite Mother", () => {
  it("plays a ready temporary Sprite at its location", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-106-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-106-298");
    settle(game);
    const sprites = game.ids("p1", "ogn-274-298", "board");
    expect(sprites).toHaveLength(1);
    expect(game.state.cards[sprites[0]]).toMatchObject({ location: "p1:base", ready: true });
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.cards[sprites[0]].zone).toBe("removed");
  });
});
