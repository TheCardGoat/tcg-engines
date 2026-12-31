import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword } from "../../../../engine/src/index.ts";
import {
  companion,
  unit,
  rune,
  discipline,
  resources,
  settle,
} from "../testing/radiance-chaos-early.ts";

describe("Momentary Companion", () => {
  it("stays permanent when played from hand on its controller's turn", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [companion], board: resources() } });
    g.energy("p1", 4);
    const id = g.id("p1", companion, "hand");
    g.playerOne.play(id);
    settle(g);
    expect(keyword(g.state, g.state.cards[id], "temporary")).toBe(0);
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.cards[id].zone).toBe("board");
  });
  it.each([false, true])(
    "Hidden play on opponent turn grants Temporary only then: %s",
    (offTurn) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [companion],
            board: [...resources(), { cardId: unit, location: "battlefield:0" }],
          },
          p2: { hand: [discipline], board: [...resources(), { cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", companion, "hand");
      g.power("p1", rune, 1);
      g.playerOne.hide(id, "battlefield:0");
      g.playerOne.endTurn();
      settle(g);
      if (offTurn) {
        g.energy("p2", 2);
        g.playerTwo.play(g.id("p2", discipline, "hand"), {
          targets: [[g.id("p2", unit, "board")]],
        });
        if (g.state.priority !== "p1") g.pass();
      } else {
        g.playerTwo.endTurn();
        settle(g);
      }
      g.playerOne.play(id);
      settle(g);
      expect(keyword(g.state, g.state.cards[id], "temporary")).toBe(offTurn ? 1 : 0);
      if (offTurn) {
        g.playerTwo.endTurn();
        settle(g);
        expect(g.state.cards[id].zone).toBe("trash");
      } else expect(g.state.cards[id].zone).toBe("board");
    },
  );
});
