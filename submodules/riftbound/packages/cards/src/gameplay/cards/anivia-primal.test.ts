import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";
describe("Anivia, Primal", () => {
  it("deals three damage to each enemy at her battlefield when attacking", () => {
    const card = "ogn-148-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: card }] },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit },
          ],
        },
      },
      fields,
    );
    const targets = game.ids("p2", unit),
      battlefield = targets.filter((id) => game.state.cards[id].location === "battlefield:0"),
      base = targets.find((id) => game.state.cards[id].location === "p2:base")!;
    game.playerOne.move([game.id("p1", card)], "battlefield:0");
    settle(game);
    expect(battlefield.map((id) => game.state.cards[id].damage)).toEqual([3, 3]);
    expect(game.state.cards[base].damage).toBe(0);
  });
});
