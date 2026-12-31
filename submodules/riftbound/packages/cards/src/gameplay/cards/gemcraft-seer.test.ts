import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, play } from "../testing/origins-effects.ts";

describe("Gemcraft Seer", () => {
  it("Gemcraft Seer's granted Vision triggers separately from printed Vision", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-100-298"],
          board: [...resources(), { cardId: "ogn-100-298" }],
          deck: ["ogn-219-298", "ogn-049-298", "ogn-088-298"],
        },
      },
      fields,
    );
    const top = game.state.players.p1.deck[0],
      next = game.state.players.p1.deck[1];
    play(game, "ogn-100-298");
    const prompt = game.state.prompt;
    if (prompt?.type !== "orderTriggers") throw new Error("Expected two Vision triggers");
    expect(prompt.ids).toHaveLength(2);
    game.playerOne.orderTriggers(prompt.ids);
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    game.playerOne.chooseCards([top]);
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [next] });
    game.playerOne.chooseCards([]);
    expect(game.state.players.p1.deck).toEqual([next, game.id("p1", "ogn-088-298", "deck"), top]);
  });
});
