import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Falling Star", () => {
  it("can choose the same unit twice, with a separate three-damage event each time", () => {
    const id = "ogn-029-298";
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [id], board: resources() },
        p2: { board: [{ cardId: "ogn-088-298" }] },
      },
      fields,
    );
    const target = g.id("p2", "ogn-088-298", "board");
    play(g, id, [[target], [target]]);
    settle(g);
    expect(
      g.state.events.flatMap((event) =>
        event.type === "damage" && event.card === target ? [event.amount] : [],
      ),
    ).toEqual([3, 3]);
  });
  it("deals three damage to each chosen unit", () => {
    const card = "ogn-029-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [card], board: resources() },
        p2: { board: [{ cardId: unit }, { cardId: unit }] },
      },
      fields,
    );
    const [first, second] = game.ids("p2", unit, "board");
    play(game, card, [[first], [second]]);
    settle(game);
    expect(game.state.cards[first].damage).toBe(3);
    expect(game.state.cards[second].damage).toBe(3);
  });
});
