import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Flurry of Blades", () => {
  it("deals one damage to all units at battlefields", () => {
    const card = "ogn-133-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [card],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }, { cardId: unit }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
      },
      fields,
    );
    const own = game.ids("p1", unit),
      field = own.find((id) => game.state.cards[id].location === "battlefield:0")!,
      base = own.find((id) => game.state.cards[id].location === "p1:base")!,
      enemy = game.id("p2", unit);
    play(game, card);
    settle(game);
    expect([
      game.state.cards[field].damage,
      game.state.cards[enemy].damage,
      game.state.cards[base].damage,
    ]).toEqual([1, 1, 0]);
  });
});
