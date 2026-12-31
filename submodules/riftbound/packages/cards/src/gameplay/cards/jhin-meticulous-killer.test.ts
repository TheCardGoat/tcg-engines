import { describe, expect, it } from "vitest";

import { suggestedActions, hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  jhin,
  consult,
  unit,
  runes,
  setup,
  settle,
  fund,
  cast,
} from "../testing/spell-energy-history.ts";

describe("Jhin's conditional alternate base cost", () => {
  for (const alternateCost of [false, true])
    it(`retains optional normal payment and Vision (alternate=${alternateCost})`, () => {
      const game = setup({ hand: [consult, jhin] });
      fund(game, consult);
      cast(game);
      settle(game);
      if (alternateCost) game.power("p1", runes.mind);
      else game.energy("p1", 4);
      const before = game.state.players.p1;
      cast(game, jhin, { alternateCost });
      settle(game);
      expect(game.state.cards[game.id("p1", jhin)].zone).toBe("board");
      expect(game.state.players.p1.energy).toBe(before.energy - (alternateCost ? 0 : 4));
      expect(game.state.players.p1.power.mind ?? 0).toBe(
        (before.power.mind ?? 0) - (alternateCost ? 1 : 0),
      );
      expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict", player: "p1" });
      game.playerOne.chooseCards([]);
      settle(game);
    });
  it("rejects the alternate cost before a qualifying spell and after turn expiry", () => {
    const game = setup({ hand: [jhin, consult] });
    game.power("p1", runes.mind);
    const action = { type: "play" as const, card: game.id("p1", jhin), alternateCost: true };
    game.playerOne.expectFailure(action);
    fund(game, consult);
    cast(game);
    settle(game);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    game.playerOne.expectFailure(action);
  });
  it("requires Mind or universal Power rather than arbitrary Power", () => {
    const game = setup({ hand: [jhin, consult] });
    fund(game, consult);
    cast(game);
    settle(game);
    game.power("p1", runes.fury);
    const before = game.state;
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", jhin), alternateCost: true });
    expect(game.state).toEqual(before);
  });
  it("suggests the alternate payment when only that cost is affordable", () => {
    const game = setup({ hand: [jhin, consult] });
    fund(game, consult);
    cast(game);
    settle(game);
    game.power("p1", runes.mind);
    const card = game.id("p1", jhin);
    const actions = [...suggestedActions(game.state, "p1")];
    expect(
      actions.some(
        (action) => action.type === "play" && action.card === card && action.alternateCost,
      ),
    ).toBe(true);
    expect(
      actions.some(
        (action) => action.type === "play" && action.card === card && !action.alternateCost,
      ),
    ).toBe(false);
  });
  it("offers and pays the alternate cost during an effect-driven play", () => {
    const help = "sfd-111-221";
    const game = setup({
      hand: [consult, help, jhin],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    fund(game, consult);
    cast(game);
    settle(game);
    fund(game, help);
    game.power("p1", runes.mind);
    cast(game, help);
    settle(game);
    const card = game.id("p1", jhin, "hand");
    game.playerOne.chooseCards([card]);
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(
      hasSuggestedAction(
        game.state,
        "p1",
        (action) => action.type === "play" && action.card === card && action.alternateCost,
      ),
    ).toBe(true);
    game.playerOne.play(card, { alternateCost: true, location: "battlefield:0" });
    settle(game);
    expect(game.state.cards[card].location).toBe("battlefield:0");
    expect(game.state.players.p1.power.mind ?? 0).toBe(0);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "predict" });
  });
  it("rejects requesting a nonexistent alternate cost", () => {
    const game = setup({ hand: [unit] });
    fund(game, unit);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", unit), alternateCost: true });
  });
});
