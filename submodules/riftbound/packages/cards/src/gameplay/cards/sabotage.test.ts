import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, projectGame } from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/resolution-selection.ts";

describe("Sabotage", () => {
  it("Sabotage reveals the full hand only on resolution and recycles only a non-unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-156-298"], board: resources() },
        p2: { hand: ["ogn-219-298", "ogn-095-298", "ogn-081-298"] },
      },
      fields,
    );
    const original = game.state.players.p2.hand,
      deck = game.state.players.p2.deck;
    play(game, "ogn-156-298");
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: original.slice(1),
    });
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
      original,
    );
    expect(projectGame(game.state, "p1").choiceCards?.map((c) => c.id)).toEqual(original.slice(1));
    for (const viewer of ["p2", undefined] as const)
      expect(
        projectGame(game.state, viewer)
          .events.filter((e) => e.type === "revealed")
          .map((e) => e.cardId),
      ).toEqual(["ogn-219-298", "ogn-095-298", "ogn-081-298"]);
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[0]] });
    game.playerOne.chooseCards([original[1]]);
    expect(game.state.players.p2.deck).toEqual([...deck, original[1]]);
    expect(game.state.players.p2.hand).toEqual([original[0], original[2]]);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "selected", player: "p1", card: original[1] }),
    );
    expect(game.state.players.p2.discardedThisTurn ?? 0).toBe(0);
    expect(projectGame(game.state, "p1").choiceCards).toBeUndefined();
  });
  it.each([{ hand: [] }, { hand: ["ogn-219-298"] }])(
    "Sabotage reveals but makes no selection without an eligible card ($hand)",
    ({ hand }) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-156-298"], board: resources() }, p2: { hand } },
        fields,
      );
      play(game, "ogn-156-298");
      settle(game);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.players.p2.hand).toHaveLength(hand.length);
      expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(hand.length);
    },
  );
});
