import { describe, expect, it } from "vitest";

import { applyAction, projectGame } from "../../../../engine/src/index.ts";

import {
  ornn,
  unit,
  gear,
  otherGear,
  big,
  setup,
  settle,
  cast,
  choose,
  events,
} from "../testing/spiritforged-inspection.ts";

describe("Ornn, Blacksmith", () => {
  it("privately looks at four, publicly reveals only the chosen gear, draws it, and recycles the rest", () => {
    const game = setup({ hand: [ornn], deck: [unit, gear, big, otherGear, unit] });
    const original = game.state.players.p1.deck;
    cast(game, ornn);
    expect(game.state.prompt).toMatchObject({
      type: "inspectDeck",
      cards: original.slice(0, 4),
      options: [original[1], original[3]],
      optional: true,
    });
    expect(projectGame(game.state, "p1").choiceCards).toHaveLength(4);
    for (const viewer of ["p2", undefined] as const) {
      expect(projectGame(game.state, viewer).choiceCards).toBeUndefined();
      expect(projectGame(game.state, viewer).events.filter((e) => e.type === "revealed")).toEqual(
        [],
      );
    }
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[0]] });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [original[1], original[3]] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [original[1]] });
    choose(game, [original[3]]);
    expect(game.state.players.p1.hand).toEqual([original[3]]);
    expect(game.state.players.p1.deck[0]).toBe(original[4]);
    expect(new Set(game.state.players.p1.deck.slice(1))).toEqual(new Set(original.slice(0, 3)));
    expect(events(game, "draw")).toHaveLength(1);
    expect(projectGame(game.state, "p2").events.filter((e) => e.type === "revealed")).toEqual([
      expect.objectContaining({ card: original[3], cardId: otherGear }),
    ]);
  });
  it("can decline even a sole gear and recycle everything without revealing it", () => {
    const game = setup({ hand: [ornn], deck: [gear] });
    const top = game.state.players.p1.deck[0];
    cast(game, ornn);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    choose(game, []);
    expect(game.state.players.p1.deck).toEqual([top]);
    expect(game.state.players.p1.hand).toEqual([]);
    expect(events(game, "revealed")).toEqual([]);
    expect(events(game, "draw")).toEqual([]);
    expect(events(game, "burnout")).toEqual([]);
  });
  it.each([{ deck: [] }, { deck: [unit] }, { deck: [gear] }])(
    "handles a short inspection without burnout ($deck)",
    ({ deck }) => {
      const game = setup({ hand: [ornn], deck });
      cast(game, ornn);
      if (game.state.prompt?.type === "inspectDeck") choose(game, [game.state.players.p1.deck[0]]);
      expect(events(game, "burnout")).toEqual([]);
      expect(events(game, "draw")).toHaveLength(deck.includes(gear) ? 1 : 0);
    },
  );
  it("triggers on hold as well as play", () => {
    const game = setup({
      deck: [unit, gear, big, unit, unit],
      board: [{ cardId: ornn, location: "battlefield:0" }],
    });
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    expect(game.state.prompt?.type).toBe("inspectDeck");
    const chosen = game.state.players.p1.deck.find((id) => game.state.cards[id].cardId === gear)!;
    choose(game, [chosen]);
    expect(game.state.players.p1.hand).toContain(chosen);
    expect(events(game, "revealed")).toEqual([expect.objectContaining({ card: chosen })]);
  });
  it("preserves a private selection through JSON serialization", () => {
    const game = setup({ hand: [ornn], deck: [unit, gear] });
    const chosen = game.state.players.p1.deck[1];
    cast(game, ornn);
    const action = { type: "chooseCards" as const, cards: [chosen] };
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(JSON.parse(JSON.stringify(result.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
  });
});
