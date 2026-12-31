import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Highlander, Yi", () => {
  it("recalls a protected unit exhausted instead of letting it die", () => {
    const card = "ogs-020-024",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card, "ogn-229-298"],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }],
        },
      },
      fields,
    );
    const target = game.id("p1", unit, "board");
    play(game, card, [[target]]);
    settle(game);
    play(game, "ogn-229-298", [[target]]);
    settle(game);
    expect(game.state.cards[target]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
  });
});
