import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  bard,
  legend,
  gear,
  unit,
  runes,
  setup,
  settle,
  play,
  paidPlay,
  target,
} from "../testing/optional-card-costs.ts";

describe("Bard, Mercurial", () => {
  it("pays with the legend before entering, then moves any chosen friendly units together", () => {
    const game = setup({
      hand: [bard],
      legend,
      board: [{ cardId: unit }, { cardId: "ogn-044-298", location: "battlefield:1", ready: false }],
    });
    const payment = game.id("p1", legend),
      source = game.id("p1", bard),
      own = game.id("p1", unit),
      other = game.id("p1", "ogn-044-298");
    paidPlay(game, bard, payment);
    expect(game.state.cards[payment].ready).toBe(false);
    expect(game.state.cards[source].zone).toBe("board");
    expect(game.state.cards[source].ready).toBe(false);
    expect(game.state.players.p1.energy).toBe(0);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === payment),
    ).toHaveLength(0);
    target(game, [source, own, other], "battlefield:0");
    expect(game.state.cards[own].location).toBe("p1:base");
    settle(game);
    for (const id of [source, own, other])
      expect(game.state.cards[id].location).toBe("battlefield:0");
    expect(game.state.cards[own].ready).toBe(true);
    expect(game.state.cards[source].ready).toBe(false);
    expect(game.state.cards[other].ready).toBe(false);
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(3);
  });
  it("can decline the payment without a ready legend and produces no movement trigger", () => {
    const game = setup({ hand: [bard], legend });
    const payment = game.id("p1", legend);
    game.playerOne.activate(payment, 0);
    paidPlay(game, bard);
    expect(game.state.cards[payment].ready).toBe(false);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.cards[game.id("p1", bard)].location).toBe("p1:base");
  });
  it("rejects enemy legends, runes, gear, duplicate payments, and exhausted legends atomically", () => {
    const game = setup({ hand: [bard], legend, board: [{ cardId: gear }] }, { legend });
    game.energy("p1", 4);
    game.power("p1", runes.mind);
    const source = game.id("p1", bard),
      payment = game.id("p1", legend),
      before = game.state;
    for (const ids of [
      [game.id("p2", legend)],
      [game.id("p1", gear)],
      [game.id("p1", runes.mind)],
      [payment, payment],
    ])
      game.playerOne.expectFailure({ type: "play", card: source, costs: [ids] });
    expect(game.state).toEqual(before);
    game.playerOne.activate(payment, 0);
    game.playerOne.expectFailure({ type: "play", card: source, costs: [[payment]] });
  });
  it("does not exhaust the legend if the base cost cannot be paid", () => {
    const game = setup({ hand: [bard], legend });
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", bard),
      costs: [[game.id("p1", legend)]],
    });
    expect(game.state).toEqual(before);
  });
  it("rejects a base and occupied battlefields as destinations without spending the trigger", () => {
    const game = setup(
      { hand: [bard], legend, board: [{ cardId: unit, location: "battlefield:1" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    paidPlay(game, bard, game.id("p1", legend));
    const source = game.id("p1", bard),
      before = game.state;
    for (const destination of ["p1:base", "p2:base", "battlefield:0", "battlefield:1"] as const)
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[source]],
        destinations: [destination],
      });
    expect(game.state).toEqual(before);
  });
  it("can choose no units after paying the cost", () => {
    const game = setup({ hand: [bard], legend });
    paidPlay(game, bard, game.id("p1", legend));
    target(game, [], "battlefield:0");
    settle(game);
    expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
    expect(game.state.cards[game.id("p1", legend)].ready).toBe(false);
  });
  it("rejects enemy units and preserves a live target after another returns in response", () => {
    const game = setup(
      { hand: [bard, "ogn-104-298"], legend, board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    paidPlay(game, bard, game.id("p1", legend));
    const source = game.id("p1", bard),
      own = game.id("p1", unit);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit)]],
      destinations: ["battlefield:0"],
    });
    target(game, [source, own], "battlefield:0");
    play(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(game.state.cards[own].location).toBe("battlefield:0");
  });
  it("suggests the optional payment and serializes the resulting destination choice", () => {
    const game = setup({ hand: [bard], legend });
    game.energy("p1", 4);
    game.power("p1", runes.mind);
    const source = game.id("p1", bard),
      payment = game.id("p1", legend);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: source, costs: [[payment]] }),
    );
    game.playerOne.play(source, { costs: [[payment]] });
    const action = {
      type: "chooseTargets" as const,
      targets: [[source]],
      destinations: ["battlefield:0" as const],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
  });
});
