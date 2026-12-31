import { describe, expect, it } from "vitest";

import { suggestedActions } from "../../../../engine/src/index.ts";

import {
  mastermind,
  unit,
  runes,
  setup,
  settle,
  play,
  scoreAction,
  scoreCost,
} from "../testing/spiritforged-passives.ts";

describe("Renata Glasc, Mastermind", () => {
  it("requires a battlefield for both manual actions and suggestions", () => {
    const game = setup({ board: [{ cardId: mastermind }] });
    scoreCost(game);
    const id = game.id("p1", mastermind);
    for (const ability of [0, 1])
      game.playerOne.expectFailure({ type: "activate", card: id, ability });
    expect(
      Array.from(suggestedActions(game.state, "p1")).some(
        (a) => a.type === "activate" && a.card === id,
      ),
    ).toBe(false);
    game.playerOne.move([id], "battlefield:0");
    game.pass();
    game.pass();
    settle(game);
    // Movement exhausted Renata: the non-exhaust draw ability remains usable.
    expect(
      Array.from(suggestedActions(game.state, "p1")).some(
        (a) => a.type === "activate" && a.card === id && a.ability === 0,
      ),
    ).toBe(true);
    game.playerOne.activate(id, 0);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it("can repeatedly draw while exhausted, paying each time", () => {
    const game = setup({
      board: [{ cardId: mastermind, location: "battlefield:0", ready: false }],
    });
    const id = game.id("p1", mastermind);
    for (let i = 0; i < 2; i++) {
      game.energy("p1", 1);
      game.power("p1", runes.mind);
      game.playerOne.activate(id, 0);
      settle(game);
    }
    expect(game.state.players.p1.hand).toHaveLength(2);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[id].ready).toBe(false);
    game.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
  });
  it("cannot pay the scoring ability's exhaustion cost twice", () => {
    const game = setup({ board: [{ cardId: mastermind, location: "battlefield:0" }] });
    scoreCost(game);
    game.act("p1", scoreAction(game));
    settle(game);
    scoreCost(game);
    const before = game.state;
    game.playerOne.expectFailure(scoreAction(game));
    expect(game.state).toEqual(before);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("rejects insufficient or wrong-domain Power atomically", () => {
    const game = setup({ board: [{ cardId: mastermind, location: "battlefield:0" }] });
    game.energy("p1", 4);
    game.power("p1", runes.order, 4);
    game.power("p1", runes.mind, 3);
    const before = game.state;
    game.playerOne.expectFailure(scoreAction(game));
    expect(game.state).toEqual(before);
    game.power("p1", runes.mind);
    game.act("p1", scoreAction(game));
    expect(game.state.cards[scoreAction(game).card].ready).toBe(false);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.points).toBe(0);
    settle(game);
    expect(game.state.players.p1.points).toBe(1);
  });
  it("finishes scoring after its source returns to hand in response", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      board: [{ cardId: mastermind, location: "battlefield:0" }],
    });
    scoreCost(game);
    game.act("p1", scoreAction(game));
    const id = game.id("p1", mastermind);
    play(game, "ogn-104-298", [[id]]);
    expect(game.state.cards[id].zone).toBe("hand");
    expect(game.state.players.p1.points).toBe(1);
  });
  it.each([0, 1])("ability %i uses normal timing", (ability) => {
    const game = setup({
      board: [{ cardId: mastermind, location: "battlefield:0" }, { cardId: unit }],
    });
    scoreCost(game);
    game.playerOne.move([game.id("p1", unit)], "battlefield:1");
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", mastermind), ability });
    game.pass();
    game.pass();
    settle(game);
    game.act("p1", scoreAction(game));
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", mastermind), ability });
  });
  it("Tianna prevents the point without refunding paid costs", () => {
    const game = setup(
      { board: [{ cardId: mastermind, location: "battlefield:0" }] },
      { board: [{ cardId: "sfd-060-221", location: "battlefield:1" }] },
    );
    scoreCost(game);
    game.act("p1", scoreAction(game));
    settle(game);
    expect(game.state.players.p1.points).toBe(0);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[scoreAction(game).card].ready).toBe(false);
  });
  it("can gain the final point at Forgotten Monument before the third turn", () => {
    const game = setup(
      { points: 7, board: [{ cardId: mastermind, location: "battlefield:0" }] },
      {},
      "sfd-209-221",
    );
    scoreCost(game);
    game.act("p1", scoreAction(game));
    settle(game);
    expect(game.state.players.p1.points).toBe(8);
    expect(game.state.winner).toBe("p1");
  });
});
