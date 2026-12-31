import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Angler Beast", () => {
  it("returns all units with two or less Might to their owners", () => {
    const small = "ogn-044-298",
      big = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["unl-132-219"], board: [...resources(), { cardId: small }] },
        p2: { board: [{ cardId: small }, { cardId: big }] },
      },
      fields,
    );
    const friendly = game.id("p1", small, "board"),
      enemy = game.id("p2", small, "board"),
      survivor = game.id("p2", big, "board");
    play(game, "unl-132-219");
    settle(game);
    expect(game.state.cards[friendly].zone).toBe("hand");
    expect(game.state.cards[enemy].zone).toBe("hand");
    expect(game.state.cards[survivor].zone).toBe("board");
  });
});
