import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Firestorm", () => {
  it("deals three damage to enemies at the chosen battlefield only", () => {
    const spell = "ogs-002-024",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [...resources(), { cardId: unit }] },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const ally = game.id("p1", unit, "board"),
      enemies = game.ids("p2", unit, "board"),
      local = enemies.find((id) => game.state.cards[id].location === "battlefield:0")!,
      other = enemies.find((id) => game.state.cards[id].location === "battlefield:1")!;
    play(game, spell, [["battlefield:0"]]);
    settle(game);
    expect([
      game.state.cards[local].damage,
      game.state.cards[other].damage,
      game.state.cards[ally].damage,
    ]).toEqual([3, 0, 0]);
  });
});
