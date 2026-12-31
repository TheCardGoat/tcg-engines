import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  legion,
  discipline,
  unit,
  small,
  runes,
  setup,
  settle,
  start,
  cast,
  fundLegion,
} from "../testing/undying-trash-plays.ts";

describe("Undying Legion", () => {
  it("plays normally from hand without Legion or an additional Power cost", () => {
    const game = setup({ hand: [legion] });
    cast(game, legion);
    expect(game.state.cards[game.id("p1", legion, "board")]).toMatchObject({
      location: "p1:base",
      ready: false,
    });
  });
  it("rejects direct trash play before another card finalizes", () => {
    const game = setup({ trash: [legion] });
    fundLegion(game);
    const action = { type: "play" as const, card: game.id("p1", legion, "trash") };
    game.playerOne.expectFailure(action);
    expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(
      expect.objectContaining(action),
    );
  });
  it("requires three Energy and Fury Power after another card finalizes", () => {
    const game = setup({ hand: [small], trash: [legion] });
    cast(game, small);
    const card = game.id("p1", legion, "trash"),
      action = { type: "play" as const, card };
    game.energy("p1", 3);
    game.power("p1", runes.calm);
    game.playerOne.expectFailure(action);
    game.power("p1", runes.fury);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    settle(game);
    expect(result.ok).toBe(true);
    expect(game.state.cards[card]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.players.p1.trash).not.toContain(card);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("counts a countered spell as the other finalized card", () => {
    const wall = "ogn-064-298";
    const game = setup(
      { hand: [discipline], trash: [legion], board: [{ cardId: unit }] },
      { hand: [wall] },
    );
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    const spell = game.id("p1", discipline);
    cast(game, wall, [[spell]], "p2");
    expect(game.state.players.p1.played).toBe(0);
    fundLegion(game);
    game.playerOne.play(game.id("p1", legion, "trash"));
    expect(game.ids("p1", legion, "board")).toHaveLength(1);
  });
  it("cannot use its own previous play as the other card", () => {
    const blade = "sfd-178-221";
    const game = setup({ hand: [legion], board: [{ cardId: blade }] });
    cast(game, legion);
    const card = game.id("p1", legion, "board");
    game.power("p1", runes.order);
    game.playerOne.activate(game.id("p1", blade, "board"), 0, {
      targets: [[card]],
      costs: [[card]],
    });
    settle(game);
    expect(game.state.cards[card].zone).toBe("trash");
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card });
  });
  it("retains normal timing and does not grant generic trash permissions", () => {
    const game = setup({ hand: [discipline], trash: [legion, small], board: [{ cardId: unit }] });
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", legion, "trash") });
    settle(game);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", small, "trash") });
    game.playerOne.play(game.id("p1", legion, "trash"));
  });
  it("resets Legion at turn boundaries and rejects another player's trash", () => {
    const game = setup({ hand: [small], trash: [legion] }, { trash: [legion] });
    cast(game, small);
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card: game.id("p2", legion, "trash") });
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", legion, "trash") });
  });
  it("can pay non-hand Accelerate independently of its trash cost", () => {
    const breacher = "sfd-029-221";
    const game = setup({ hand: [small], trash: [legion], board: [{ cardId: breacher }] });
    cast(game, small);
    fundLegion(game);
    const card = game.id("p1", legion, "trash"),
      action = { type: "play" as const, card, accelerate: true };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.power("p1", runes.fury);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[card].ready).toBe(true);
  });
});
