import { describe, expect, it } from "vitest";
import { might } from "../../../../engine/src/index.ts";

import { grayback, small, gear, setup, settle } from "../testing/empower-targeted-triggers.ts";

describe("Escaped Grayback", () => {
  it.each([false, true])("can kill another friendly unit or itself (%s)", (self) => {
    const g = setup({ board: [{ cardId: grayback }, { cardId: small }] }),
      id = g.id("p1", grayback, "board"),
      victim = self ? id : g.id("p1", small, "board");
    g.playerOne.activate(id, 0, { costs: [[victim]] });
    expect(g.state.cards[victim].zone).toBe("trash");
    settle(g);
    if (self) expect(g.state.cards[id].empowered).toBeUndefined();
    else expect(might(g.state, g.state.cards[id])).toBe(5);
  });
  it("rejects enemy and gear sacrifices", () => {
    const g = setup(
      { board: [{ cardId: grayback }, { cardId: gear }] },
      { board: [{ cardId: small }] },
    );
    for (const victim of [g.id("p1", gear, "board"), g.id("p2", small, "board")])
      g.playerOne.expectFailure({
        type: "activate",
        card: g.id("p1", grayback, "board"),
        ability: 0,
        costs: [[victim]],
      });
  });
});
