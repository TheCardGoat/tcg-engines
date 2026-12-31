import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  unit,
  standard,
  encore,
  draw,
  runes,
  setup,
  settle,
  end,
  fund,
  play,
} from "../testing/radiance-circle-amphitheater-rakelstake-monastery.ts";

describe("Hunters' Circle", () => {
  it("discounts the first gear or unit together, preserves Power, and rolls back failed plays", () => {
    const g = setup({
      hand: [standard, unit],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const gear = play(g, standard, "battlefield:0", 1);
    expect(g.state.cards[gear].zone).toBe("board");
    expect(g.state.players.p1.energy).toBe(0);
    expect(g.state.players.p1.power.fury).toBe(0);
    g.energy("p1", 3);
    const card = g.id("p1", unit, "hand"),
      before = g.state;
    g.playerOne.expectFailure({ type: "play", card, location: "battlefield:0" });
    expect(g.state).toEqual(before);
    g.energy("p1", 1);
    g.playerOne.play(card, { location: "battlefield:0" });
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("does not spend the local first play on a base unit or a spell", () => {
    const g = setup({
      hand: [unit, unit, draw],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const [first, second] = g.ids("p1", unit, "hand");
    fund(g, unit);
    g.playerOne.play(first);
    settle(g);
    play(g, draw);
    g.energy("p1", 3);
    const action = { type: "play" as const, card: second, location: "battlefield:0" as const };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("does not require control and keeps players and turns independent", () => {
    const g = setup(
      { hand: [standard, standard] },
      { hand: [standard], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    play(g, standard, "battlefield:0", 1);
    end(g);
    play(g, standard, "battlefield:0", 1, "p2");
    // Deploy gear dies on the opposing hold; that does not change its earlier payment history.
    end(g);
    play(g, standard, "battlefield:0", 1);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("lets the first neutral token's discount pay Accelerate Energy without multiplying the discount", () => {
    const g = setup({
      hand: [encore, unit],
      board: [{ cardId: "sfd-029-221" }, { cardId: unit, location: "battlefield:0" }],
    });
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    settle(g);
    expect(g.state.prompt?.type).toBe("finalizePlay");
    const first = g.state.pendingPlays![0].card;
    g.power("p1", runes.fury, 1);
    g.playerOne.play(first, { location: "battlefield:0", accelerate: true });
    settle(g);
    expect(g.state.cards[first].ready).toBe(true);
    expect(g.state.players.p1.energy).toBe(0);
    const second = g.state.pendingPlays![0].card;
    g.playerOne.play(second, { location: "p1:base" });
    settle(g);
    g.energy("p1", 3);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:0",
    });
  });
  it("a direct zero-cost token still consumes its location's first play", () => {
    const g = setup({ hand: [encore, unit], board: [{ cardId: unit, location: "battlefield:0" }] });
    fund(g, encore);
    g.playerOne.play(g.id("p1", encore, "hand"), { modes: [1, 2], targets: [[]] });
    settle(g);
    g.playerOne.chooseLocation("battlefield:0");
    settle(g);
    g.playerOne.chooseLocation("p1:base");
    settle(g);
    expect(g.state.players.p1.unitOrGearFinalizationLocations).toEqual(["battlefield:0"]);
    g.energy("p1", 3);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", unit, "hand"),
      location: "battlefield:0",
    });
  });
  it("does not reduce an off-turn facedown unit's Accelerate cost", () => {
    const hidden = "rad-095-167";
    const g = setup(
      {
        hand: [hidden],
        board: [{ cardId: "sfd-029-221" }, { cardId: unit, location: "battlefield:0" }],
      },
      { hand: [draw] },
    );
    const card = g.id("p1", hidden, "hand");
    g.power("p1", runes.chaos, 1);
    g.playerOne.hide(card, "battlefield:0");
    end(g);
    fund(g, draw, 0, "p2");
    g.playerTwo.play(g.id("p2", draw, "hand"));
    g.pass();
    g.power("p1", runes.chaos, 1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card, accelerate: true });
    expect(g.state).toEqual(before);
    g.energy("p1", 1);
    g.playerOne.play(card, { accelerate: true });
    settle(g);
    expect(g.state.cards[card].ready).toBe(true);
    expect(g.state.players.p1.energy).toBe(0);
  });
});
