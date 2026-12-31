import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  smoke,
  unit,
  big,
  sprite,
  retreat,
  flash,
  portal,
  runes,
  setup,
  settle,
  fund,
  start,
  cast,
  end,
  repeat,
} from "../testing/unleashed-linked-locations.ts";

describe("Smoke and Mirrors", () => {
  for (const temporaryFirst of [false, true])
    it(`swaps both units if the ${temporaryFirst ? "first" : "second"} has Temporary, then draws`, () => {
      const game = setup({
        hand: [smoke],
        board: [
          { cardId: sprite, location: "battlefield:0", ready: false },
          { cardId: unit, ready: false },
        ],
      });
      const token = game.id("p1", sprite, "board"),
        ordinary = game.id("p1", unit, "board");
      const targets = temporaryFirst ? [[token], [ordinary]] : [[ordinary], [token]];
      cast(game, smoke, targets);
      expect(game.state.cards[token]).toMatchObject({ location: "p1:base", ready: false });
      expect(game.state.cards[ordinary]).toMatchObject({ location: "battlefield:0", ready: false });
      expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
      expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(2);
    });
  it("requires two distinct friendly units at different locations, but Temporary is not a targeting restriction", () => {
    const game = setup(
      {
        hand: [smoke],
        board: [{ cardId: unit }, { cardId: unit }, { cardId: big, location: "battlefield:0" }],
      },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const [first, same] = game.ids("p1", unit, "board"),
      elsewhere = game.id("p1", big, "board");
    fund(game, smoke);
    const card = game.id("p1", smoke, "hand");
    for (const second of [first, same, game.id("p2", unit, "board")])
      game.playerOne.expectFailure({ type: "play", card, targets: [[first], [second]] });
    const action = { type: "play" as const, card, targets: [[first], [elsewhere]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    let suggested = false;
    for (const candidate of suggestedActions(game.state, "p1")) {
      if (
        candidate.type === "play" &&
        candidate.card === card &&
        JSON.stringify(candidate.targets) === JSON.stringify(action.targets)
      ) {
        suggested = true;
        break;
      }
    }
    expect(suggested).toBe(true);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[first].location).toBe("p1:base");
    expect(game.state.cards[elsewhere].location).toBe("battlefield:0");
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
  });
  for (const targetToReturn of [0, 1])
    it(`still draws when target ${targetToReturn + 1} returns to hand`, () => {
      const game = setup({
        hand: [smoke, retreat],
        board: [{ cardId: "unl-081-219", location: "battlefield:0" }, { cardId: unit }],
      });
      const first = game.id("p1", "unl-081-219", "board"),
        second = game.id("p1", unit, "board");
      start(game, smoke, [[first], [second]]);
      cast(game, retreat, [[[first, second][targetToReturn]]]);
      expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(0);
      expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
    });
  it("does not swap after both targets converge at base", () => {
    const game = setup({
      hand: [smoke, flash],
      board: [{ cardId: sprite, location: "battlefield:0" }, { cardId: unit }],
    });
    const first = game.id("p1", sprite, "board"),
      second = game.id("p1", unit, "board");
    start(game, smoke, [[first], [second]]);
    cast(game, flash, [[first]]);
    expect(game.state.cards[first].location).toBe("p1:base");
    expect(game.state.cards[second].location).toBe("p1:base");
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(1);
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
  });
  it("negates one prohibited move without negating the other or the draw", () => {
    const game = setup({
      hand: [smoke],
      board: [{ cardId: "unl-111-219", location: "battlefield:0" }, { cardId: sprite }],
    });
    const sentry = game.id("p1", "unl-111-219", "board"),
      token = game.id("p1", sprite, "board");
    cast(game, smoke, [[sentry], [token]]);
    expect(game.state.cards[sentry].location).toBe("battlefield:0");
    expect(game.state.cards[token].location).toBe("battlefield:0");
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(1);
  });
  it("from Hidden restricts only the first target to the hidden battlefield", () => {
    const game = setup(
      {
        hand: [smoke],
        board: [
          { cardId: "unl-081-219", location: "battlefield:0" },
          { cardId: unit },
          { cardId: big, location: "battlefield:1" },
        ],
      },
      { hand: ["ogn-058-298"], board: [{ cardId: unit }] },
    );
    game.power("p1", runes.body, 1);
    const card = game.id("p1", smoke, "hand");
    game.playerOne.hide(card, "battlefield:0");
    end(game);
    start(game, "ogn-058-298", [[game.id("p2", unit, "board")]], "p2");
    game.pass();
    const local = game.id("p1", "unl-081-219", "board"),
      base = game.id("p1", unit, "board"),
      remote = game.id("p1", big, "board");
    game.playerOne.expectFailure({ type: "play", card, targets: [[remote], [base]] });
    game.playerOne.play(card, { targets: [[local], [base]] });
    settle(game);
    expect(game.state.cards[local].location).toBe("p1:base");
    expect(game.state.cards[base].location).toBe("battlefield:0");
  });
  it("Repeat remaps its linked targets and conditional movement separately", () => {
    const game = setup({
      hand: [smoke],
      board: [{ cardId: sprite, location: "battlefield:0" }, { cardId: unit }, { cardId: portal }],
    });
    const first = game.id("p1", sprite, "board"),
      second = game.id("p1", unit, "board");
    repeat(game);
    game.energy("p1", 4);
    game.playerOne.play(game.id("p1", smoke, "hand"), {
      repeat: [0],
      targets: [[first], [second], [first], [second]],
    });
    settle(game);
    expect(game.state.cards[first].location).toBe("battlefield:0");
    expect(game.state.cards[second].location).toBe("p1:base");
    expect(game.state.players.p1.cardsDrawnThisTurn).toBe(2);
  });
});
