import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";
describe("Stormbringer, Volibear", () => {
  it("deals the base unit's Might to enemies at a battlefield, then moves it there", () => {
    const card = "ogn-250-298",
      unit = "ogn-219-298",
      enemy = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: [...resources(), { cardId: unit }] },
        p2: {
          board: [
            { cardId: enemy, location: "battlefield:0" },
            { cardId: enemy, location: "battlefield:1" },
          ],
        },
      },
      fields,
    );
    const source = game.id("p1", unit, "board"),
      enemies = game.ids("p2", enemy),
      local = enemies.find((id) => game.state.cards[id].location === "battlefield:0")!,
      other = enemies.find((id) => game.state.cards[id].location === "battlefield:1")!,
      amount = might(game.state, game.state.cards[source]);
    play(game, card, [[source], ["battlefield:0"]]);
    settle(game);
    expect(game.state.cards[local].damage).toBe(amount);
    expect(game.state.cards[other].damage).toBe(0);
    expect(game.state.cards[source].location).toBe("battlefield:0");
  });
});
