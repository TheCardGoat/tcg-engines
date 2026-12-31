import { describe, expect, it } from "vitest";

import { tome, barbara, formula, gear, setup, settle, empowerGear } from "../testing/disempower.ts";

describe("Barbara disempowers", () => {
  it("Barbara disempowers an enemy gear instead of killing it", () => {
    const g = setup(
        { hand: [barbara], board: [{ cardId: formula }] },
        { board: [{ cardId: tome }] },
      ),
      target = g.id("p2", tome, "board");
    empowerGear(g, target);
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", barbara, "hand"));
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(g.state.cards[target]).toMatchObject({ zone: "board", empowered: false });
  });
  it.each([6, 7, 8])("Barbara requires seven controlled runes (%i)", (count) => {
    const g = setup({ hand: [barbara] }, { board: [{ cardId: gear }] }, count),
      target = g.id("p2", gear, "board");
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", barbara, "hand"));
    settle(g);
    if (count >= 7) {
      expect(g.state.prompt?.type).toBe("targets");
      g.playerOne.chooseTargets([[target]]);
      settle(g);
    } else expect(g.state.prompt).toBeUndefined();
    expect(g.state.cards[target].zone).toBe(count >= 7 ? "trash" : "board");
  });
});
