import { describe, expect, it } from "vitest";

import { applyAction, might } from "../../../../engine/src/index.ts";

import {
  unit,
  retreat,
  flash,
  runes,
  setup,
  cast,
  end,
  hwei,
  gear,
  choose,
  pick,
  move,
} from "../testing/unleashed-private-choices.ts";

describe("Hwei's discard branches", () => {
  for (const discarded of [unit, flash])
    it(`permits a response between discarding ${discarded} and resolving its reflexive effect`, () => {
      const game = setup({
        hand: [retreat, discarded],
        board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
      });
      const card = game.id("p1", hwei, "board");
      move(game, card);
      game.playerOne.chooseCards([game.id("p1", discarded, "hand")]);
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.prompt).toBeUndefined();
      cast(game, retreat, [[card]]);
      expect(game.state.cards[card].zone).toBe("hand");
      expect(might(game.state, game.state.cards[card])).toBe(5);
      expect(game.state.players.p1.cardsDrawnThisTurn).toBe(discarded === unit ? 1 : 2);
    });
  it("can discard the card just drawn and chooses runes only afterward", () => {
    const game = setup({
      deck: [gear, unit],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    const top = game.state.players.p1.deck[0];
    move(game, game.id("p1", hwei, "board"));
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", options: [top] });
    pick(game, [top]);
    expect(game.state.prompt?.type).toBe("targets");
    choose(game, [[]]);
    expect(game.state.cards[top].zone).toBe("trash");
  });
  it("has no branch if it cannot draw or discard a card", () => {
    const game = setup({
      deck: [],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", hwei, "board");
    move(game, card);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(0);
    expect(might(game.state, game.state.cards[card])).toBe(5);
    expect(game.state.events.filter((e) => e.type === "discarded")).toHaveLength(0);
  });
  for (const discarded of [unit, gear, retreat])
    it(`applies only the branch for ${discarded}`, () => {
      const game = setup({
        hand: [discarded],
        board: [
          { cardId: hwei },
          { cardId: unit, location: "battlefield:0" },
          { cardId: runes.mind, ready: false },
        ],
      });
      const card = game.id("p1", hwei, "board"),
        discard = game.id("p1", discarded, "hand");
      const rune = game.ids("p1", runes.mind, "board").find((id) => !game.state.cards[id].ready)!;
      move(game, card);
      expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
      expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
      const action = { type: "chooseCards" as const, cards: [discard] };
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      pick(game, [discard]);
      if (discarded === gear) choose(game, [[rune]]);
      expect(game.state.cards[discard].zone).toBe("trash");
      expect(game.state.players.p1.cardsDrawnThisTurn).toBe(discarded === retreat ? 2 : 1);
      expect(game.state.cards[rune].ready).toBe(discarded === gear);
      expect(might(game.state, game.state.cards[card])).toBe(discarded === unit ? 8 : 5);
      end(game);
      expect(might(game.state, game.state.cards[card])).toBe(5);
    });
  it("can choose zero runes after drawing and discarding a gear", () => {
    const game = setup({
      hand: [gear],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    move(game, game.id("p1", hwei, "board"));
    pick(game, [game.id("p1", gear, "hand")]);
    choose(game, [[]]);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
  });
  it("allows up to two enemy runes and does not allow units as rune targets", () => {
    const game = setup(
      { hand: [gear], board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }] },
      {
        board: [
          { cardId: runes.mind, ready: false },
          { cardId: runes.calm, ready: false },
        ],
      },
    );
    move(game, game.id("p1", hwei, "board"));
    pick(game, [game.id("p1", gear, "hand")]);
    const runesToReady = [runes.mind, runes.calm].map(
      (r) => game.ids("p2", r, "board").find((id) => !game.state.cards[id].ready)!,
    );
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", unit, "board")]],
    });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[...runesToReady, game.id("p2", runes.body, "board")]],
    });
    choose(game, [runesToReady]);
    for (const id of runesToReady) expect(game.state.cards[id].ready).toBe(true);
  });
  it("still draws and discards after Hwei leaves, but cannot modify his new incarnation", () => {
    const game = setup({
      hand: [retreat, unit],
      board: [{ cardId: hwei }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", hwei, "board");
    game.playerOne.move([card], "battlefield:0");
    cast(game, retreat, [[card]]);
    pick(game, [game.id("p1", unit, "hand")]);
    expect(game.state.cards[card].zone).toBe("hand");
    expect(might(game.state, game.state.cards[card])).toBe(5);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
  });
});
