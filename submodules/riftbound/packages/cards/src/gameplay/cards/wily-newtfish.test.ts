import { describe, expect, it } from "vitest";
import { keyword, might } from "../../../../engine/src/index.ts";

import {
  fish,
  diplomat,
  crowd,
  svell,
  setup,
  settle,
  play,
  spend,
} from "../testing/level-abilities.ts";

describe("Wily Newtfish's gain history", () => {
  it("having XP from previous turns does not activate its bonuses", () => {
    const game = setup({ xp: 20, board: [{ cardId: fish }] });
    const card = game.state.cards[game.id("p1", fish)];
    expect(might(game.state, card)).toBe(4);
    expect(keyword(game.state, card, "ganking")).toBe(0);
  });
  it("gaining then spending all XP keeps the bonuses until the turn ends", () => {
    const game = setup({ xp: 1, hand: [diplomat], board: [{ cardId: fish }, { cardId: crowd }] });
    const id = game.id("p1", fish);
    play(game, diplomat);
    spend(game);
    expect(game.state.players.p1.xp).toBe(0);
    expect(might(game.state, game.state.cards[id])).toBe(5);
    expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(1);
    game.playerOne.endTurn();
    settle(game);
    expect(might(game.state, game.state.cards[id])).toBe(4);
    expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(0);
  });
  it("a fish played after the XP gain also gets the bonuses", () => {
    const game = setup({ hand: [diplomat, fish] });
    play(game, diplomat);
    play(game, fish);
    expect(might(game.state, game.state.cards[game.id("p1", fish)])).toBe(5);
  });
  it("a copied printed ability independently grants another bonus", () => {
    const game = setup({ hand: [diplomat], board: [{ cardId: fish }, { cardId: svell }] });
    const id = game.id("p1", fish);
    game.playerOne.activate(game.id("p1", svell), 0, { targets: [[id]] });
    settle(game);
    play(game, diplomat);
    expect(might(game.state, game.state.cards[id])).toBe(6);
    expect(keyword(game.state, game.state.cards[id], "ganking")).toBe(2);
  });
  it("can move between battlefields after gaining XP", () => {
    const game = setup({ hand: [diplomat], board: [{ cardId: fish, location: "battlefield:0" }] });
    const id = game.id("p1", fish);
    game.playerOne.expectFailure({ type: "move", cards: [id], destination: "battlefield:1" });
    play(game, diplomat);
    game.playerOne.move([id], "battlefield:1");
    expect(game.state.cards[id].location).toBe("battlefield:1");
  });
});
