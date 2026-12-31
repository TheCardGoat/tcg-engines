import { describe, expect, it } from "vitest";

import {
  monastery,
  unit,
  draw,
  runes,
  setup,
  settle,
  conquer,
} from "../testing/radiance-circle-amphitheater-rakelstake-monastery.ts";

describe("Ruined Monastery", () => {
  it.each([false, true])(
    "decides whether to perform the whole trigger at finalization, choice %s",
    (accept) => {
      const g = setup(
        { hand: [draw], runeDeck: [runes.fury, runes.fury], board: [{ cardId: unit }] },
        {},
        [monastery, "ogn-278-298"],
      );
      const card = g.id("p1", draw, "hand"),
        rune = g.state.players.p1.runeDeck[0];
      conquer(g);
      expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1" });
      g.playerOne.chooseTargets([], { payCost: accept });
      expect(g.state.cards[card].zone).toBe("hand");
      settle(g);
      if (accept) {
        expect(g.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
        g.playerOne.chooseCards([card]);
        settle(g);
        expect(g.state.cards[card].zone).toBe("trash");
        expect(g.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
        expect(g.state.players.p1.runeDeck).toHaveLength(1);
      } else {
        expect(g.state.cards[card].zone).toBe("hand");
        expect(g.state.players.p1.runeDeck).toHaveLength(2);
      }
    },
  );
  it("still channels when there is no card to discard", () => {
    const g = setup({ runeDeck: [runes.fury], board: [{ cardId: unit }] }, {}, [
      monastery,
      "ogn-278-298",
    ]);
    const rune = g.state.players.p1.runeDeck[0];
    conquer(g);
    g.playerOne.chooseTargets([], { payCost: true });
    settle(g);
    expect(g.state.cards[rune]).toMatchObject({ zone: "board", ready: false });
    expect(g.state.players.p1.hand).toHaveLength(0);
  });
  it("still discards if there is no rune to channel", () => {
    const g = setup({ hand: [draw], board: [{ cardId: unit }] }, {}, [monastery, "ogn-278-298"]);
    const card = g.id("p1", draw, "hand");
    conquer(g);
    g.playerOne.chooseTargets([], { payCost: true });
    settle(g);
    g.playerOne.chooseCards([card]);
    settle(g);
    expect(g.state.cards[card].zone).toBe("trash");
    expect(g.state.players.p1.runeDeck).toHaveLength(0);
  });
});
