import { describe, expect, it } from "vitest";

import {
  unit,
  runes,
  setup,
  settle,
  end,
  conquer,
} from "../testing/radiance-vista-memorial-hideout.ts";

describe("Cosmic Vista", () => {
  it.each([0, 1, 4])(
    "checks the Rune Deck at holding, before the normal channel: %s runes",
    (amount) => {
      const g = setup({
        runeDeck: Array(amount).fill(runes.fury),
        board: [{ cardId: unit, location: "battlefield:0" }],
      });
      end(g);
      end(g);
      expect(g.state.players.p1.points).toBe(amount === 0 ? 2 : 1);
      expect(g.state.players.p1.runeDeck).toHaveLength(Math.max(0, amount - 2));
    },
  );
  it("scores for the holding controller rather than the battlefield owner", () => {
    const g = setup(
      { runeDeck: [runes.fury] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    end(g);
    expect(g.state.players.p2.points).toBe(2);
    expect(g.state.players.p1.points).toBe(0);
  });
  it("does not recheck its fulfilled trigger condition after a Rune is recycled in response", () => {
    const g = setup({ board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    g.playerTwo.endTurn();
    expect(g.state.chain).toHaveLength(1);
    expect(g.state.players.p1.points).toBe(1);
    g.power("p1", runes.fury, 1);
    expect(g.state.players.p1.runeDeck).toHaveLength(1);
    settle(g);
    expect(g.state.players.p1.points).toBe(2);
  });
  it("does not award its extra point on conquer", () => {
    const g = setup({ board: [{ cardId: unit }] });
    conquer(g);
    expect(g.state.players.p1.points).toBe(1);
  });
  it("can award the winning point as a card effect", () => {
    const g = setup({ points: 6, board: [{ cardId: unit, location: "battlefield:0" }] });
    end(g);
    end(g);
    expect(g.state.players.p1.points).toBe(8);
    expect(g.state.winner).toBe("p1");
  });
});
