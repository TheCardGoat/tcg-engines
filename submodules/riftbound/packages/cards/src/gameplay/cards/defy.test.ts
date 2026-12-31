import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, resources, play, settle } from "../testing/triggers.ts";

describe("Defy", () => {
  it("counters an eligible spell before it changes the unit or draws", () => {
    const counter = "ogn-045-298",
      spell = "ogn-095-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [...resources(), { cardId: unit }] },
        p2: { hand: [counter], board: resources() },
      },
      fields,
    );
    const target = game.id("p1", unit, "board"),
      before = might(game.state, game.state.cards[target]),
      deck = game.state.players.p1.deck.length;
    play(game, spell, [[target]]);
    game.pass();
    play(game, counter, [[game.id("p1", spell)]], "p2");
    settle(game);
    expect(game.state.cards[game.id("p1", spell)].zone).toBe("trash");
    expect(might(game.state, game.state.cards[target])).toBe(before);
    expect(game.state.players.p1.deck).toHaveLength(deck);
  });
  it("cannot counter a spell costing more than one Power", () => {
    const counter = "ogn-045-298",
      spell = "ogn-229-298",
      unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: [...resources(), { cardId: unit }] },
        p2: { hand: [counter], board: resources() },
      },
      fields,
    );
    play(game, spell, [[game.id("p1", unit, "board")]]);
    game.pass();
    game.energy("p2", 1);
    game.power("p2", "ogn-042-298");
    game.playerTwo.expectFailure({
      type: "play",
      card: game.id("p2", counter),
      targets: [[game.id("p1", spell)]],
    });
    settle(game);
    expect(game.state.cards[game.id("p1", unit)].zone).toBe("trash");
  });
});
