import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";

import { fields, resources, settle, fund } from "../testing/repeat.ts";

describe("Called Shot", () => {
  it("Called Shot keeps inspection selections separate and resumes exactly after serialization", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["sfd-122-221"], board: resources() } },
      fields,
    );
    const [a, b, c, d] = game.state.players.p1.deck;
    fund(game, "sfd-122-221", true);
    game.playerOne.play(game.id("p1", "sfd-122-221"), { repeat: [0] });
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: [a, b] });
    game.playerOne.chooseCards([a]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: [c, d] });
    const before = game.state,
      action = { type: "chooseCards" as const, cards: [d] };
    const replay = applyAction(JSON.parse(JSON.stringify(before)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    expect(game.state.players.p1.hand).toEqual([a, d]);
    expect(game.state.players.p1.deck.slice(-2)).toEqual([b, c]);
  });
});
