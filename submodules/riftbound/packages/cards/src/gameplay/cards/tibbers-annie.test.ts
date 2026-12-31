import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Tibbers, Annie", () => {
  it("deals three damage to all battlefield units when played", () => {
    const unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogs-018-024"],
          board: [...resources(), { cardId: unit }, { cardId: unit, location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
      },
      fields,
    );
    const friendly = game.ids("p1", unit, "board"),
      base = friendly.find((id) => game.state.cards[id].location === "p1:base")!,
      field = friendly.find((id) => id !== base)!,
      enemy = game.id("p2", unit, "board");
    play(game, "ogs-018-024");
    settle(game);
    expect(game.state.cards[field].damage).toBe(3);
    expect(game.state.cards[enemy].damage).toBe(3);
    expect(game.state.cards[base].damage).toBe(0);
  });
});
