import { describe, expect, it } from "vitest";

import {
  unit,
  runes,
  settle,
  fixture,
  triggers,
  payTrigger,
} from "../testing/mighty-transitions.ts";

describe("a buff from", () => {
  it("a buff from four to five triggers Fiora and readies the same unit after paying Order", () => {
    const game = fixture([], { legend: "ogn-257-298", board: [{ cardId: unit, ready: false }] });
    const id = game.id("p1", unit, "board");
    game.energy("p1", 1);
    game.playerOne.activate(game.id("p1", "ogn-257-298"), 0, { targets: [[id]] });
    settle(game);
    expect(triggers(game)).toHaveLength(1);
    expect(game.state.cards[id].ready).toBe(false);
    game.power("p1", runes.order);
    payTrigger(game);
    expect(game.state.cards[id].ready).toBe(false);
    settle(game);
    expect(game.state.cards[id].ready).toBe(true);
    expect(game.state.players.p1.power.order).toBe(0);
  });
});
