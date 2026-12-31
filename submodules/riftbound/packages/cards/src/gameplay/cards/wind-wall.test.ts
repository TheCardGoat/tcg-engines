import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Wind Wall", () => {
  it("counters a high-Power kill spell in response", () => {
    const counter = "ogn-064-298",
      spell = "ogn-229-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [...resources(), { cardId: unit }] },
        p2: { hand: [counter], board: resources() },
      },
      fields,
    );
    const target = game.id("p1", unit, "board");
    play(game, spell, [[target]]);
    game.pass();
    play(game, counter, [[game.id("p1", spell)]], "p2");
    settle(game);
    expect(game.state.cards[game.id("p1", spell)].zone).toBe("trash");
    expect(game.state.cards[target].zone).toBe("board");
  });
});
