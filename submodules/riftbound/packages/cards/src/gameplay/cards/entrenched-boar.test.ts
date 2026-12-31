import { describe, expect, it } from "vitest";

import {
  boar,
  unit,
  retreat,
  ride,
  setup,
  settle,
  fund,
  playBoar,
  choose,
  end,
} from "../testing/entrenched-boar-and-radiance-runes.ts";

describe("Entrenched Boar", () => {
  it.each([false, true])(
    "offers its replacement during entry and enters ready only if chosen: %s",
    (ready) => {
      const g = setup({ hand: [boar] });
      const card = playBoar(g);
      expect(g.state.players.p1.energy).toBe(0);
      choose(g, card, ready);
      expect(g.state.cards[card]).toMatchObject({ zone: "board", location: "p1:base", ready });
      expect(!!g.state.cards[card].cannotMoveThisTurn).toBe(ready);
      expect(g.state.players.p1.energy).toBe(0);
      expect(g.state.events.filter((e) => e.type === "played" && e.card === card)).toHaveLength(1);
      if (ready) {
        const before = g.state;
        g.playerOne.expectFailure({ type: "move", cards: [card], destination: "battlefield:0" });
        expect(g.state).toEqual(before);
        expect(g.state.cards[card].ready).toBe(true);
      }
    },
  );
  it("rejects wrong-player, wrong-card, duplicate, and ordered entry decisions atomically", () => {
    const g = setup({ hand: [boar], board: [{ cardId: unit }] });
    const card = playBoar(g),
      other = g.id("p1", unit, "board"),
      before = g.state;
    g.playerTwo.expectFailure({ type: "chooseCards", cards: [card] });
    for (const action of [
      { type: "chooseCards" as const, cards: [other] },
      { type: "chooseCards" as const, cards: [card, card] },
      { type: "chooseCards" as const, cards: [card], order: [card] },
    ])
      g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    choose(g, card, true);
    expect(g.state.cards[card].ready).toBe(true);
  });
  it("blocks effect movement before payment without preventing unrelated effects", () => {
    const g = setup({ hand: [boar, ride, retreat] });
    const card = playBoar(g);
    choose(g, card, true);
    fund(g, ride);
    const action = {
        type: "play" as const,
        card: g.id("p1", ride, "hand"),
        targets: [[card]],
        destinations: ["battlefield:0" as const],
      },
      before = g.state;
    g.playerOne.expectFailure(action);
    expect(g.state).toEqual(before);
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[card]] });
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ zone: "hand", cannotMoveThisTurn: undefined });
  });
  it("permits effect movement when ready entry was declined", () => {
    const g = setup({ hand: [boar, ride] });
    const card = playBoar(g);
    choose(g, card, false);
    fund(g, ride);
    g.playerOne.play(g.id("p1", ride, "hand"), {
      targets: [[card]],
      destinations: ["battlefield:0"],
    });
    settle(g);
    expect(g.state.cards[card]).toMatchObject({ location: "battlefield:0", ready: true });
  });
  it("expires the movement prohibition at the end of the turn", () => {
    const g = setup({ hand: [boar] });
    const card = playBoar(g);
    choose(g, card, true);
    end(g);
    expect(g.state.cards[card].cannotMoveThisTurn).toBeUndefined();
    end(g);
    g.playerOne.move([card], "battlefield:0");
    settle(g);
    expect(g.state.cards[card].location).toBe("battlefield:0");
  });
  it("keeps the restriction specific to the incarnation that chose ready entry", () => {
    const g = setup({ hand: [boar, retreat, ride] });
    const card = playBoar(g);
    choose(g, card, true);
    const version = g.state.cards[card].version;
    fund(g, retreat);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[card]] });
    settle(g);
    playBoar(g);
    choose(g, card, false);
    expect(g.state.cards[card].version).toBeGreaterThan(version);
    fund(g, ride);
    g.playerOne.play(g.id("p1", ride, "hand"), {
      targets: [[card]],
      destinations: ["battlefield:0"],
    });
    settle(g);
    expect(g.state.cards[card].location).toBe("battlefield:0");
  });
  it("can decline its own replacement while entering ready from Riven's independent effect", () => {
    const g = setup({
      legend: "rad-149-167",
      hand: [boar],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const card = playBoar(g, "battlefield:0");
    choose(g, card, false);
    expect(g.state.cards[card].ready).toBe(true);
    expect(g.state.cards[card].cannotMoveThisTurn).toBeUndefined();
    g.playerOne.move([card], "p1:base");
    settle(g);
    expect(g.state.cards[card].location).toBe("p1:base");
  });
  it("uses the same replacement when replayed through a pending free-cost effect", () => {
    const fallen = "rad-135-167";
    const g = setup({ hand: [fallen], trash: [boar] });
    const card = g.id("p1", boar, "trash");
    fund(g, fallen);
    g.playerOne.play(g.id("p1", fallen, "hand"), { targets: [[card]] });
    settle(g);
    expect(g.state.prompt?.type).toBe("finalizePlay");
    g.playerOne.play(card);
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "readyEntry", options: [card] });
    choose(g, card, true);
    expect(g.state.cards[card]).toMatchObject({
      zone: "board",
      ready: true,
      cannotMoveThisTurn: true,
    });
    expect(g.state.players.p1.energy).toBe(0);
  });
});
