import { describe, expect, it } from "vitest";

import { might, definition } from "../../../../engine/src/index.ts";

import {
  amphitheater,
  unit,
  champion,
  setup,
  settle,
  play,
} from "../testing/radiance-circle-amphitheater-rakelstake-monastery.ts";

describe("Packed Amphitheater", () => {
  it.each([amphitheater, "rad-184-167"])(
    "continuously boosts only champion units here and removes the bonus on departure: %s",
    (printing) => {
      const g = setup(
        {
          hand: ["ogn-104-298"],
          board: [
            { cardId: champion },
            { cardId: champion, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
        {},
        [printing, "ogn-278-298"],
      );
      const [atBase, here] = g.ids("p1", champion, "board");
      expect(might(g.state, g.state.cards[atBase])).toBe(3);
      expect(might(g.state, g.state.cards[here])).toBe(4);
      expect(might(g.state, g.state.cards[g.id("p1", unit, "board")])).toBe(4);
      g.playerOne.move([atBase], "battlefield:0");
      settle(g);
      expect(might(g.state, g.state.cards[atBase])).toBe(4);
      play(g, "ogn-104-298", "p1:base", 0, "p1", [[atBase]]);
      expect(might(g.state, g.state.cards[atBase])).toBe(3);
    },
  );
  it("boosts opposing champions in the same combat regardless of ownership", () => {
    const g = setup(
      { board: [{ cardId: champion, owner: "p2" }] },
      { board: [{ cardId: champion, location: "battlefield:0" }] },
      [amphitheater, "ogn-278-298"],
    );
    const attacker = g.id("p1", champion, "board"),
      defender = g.id("p2", champion, "board");
    g.playerOne.move([attacker], "battlefield:0");
    settle(g);
    expect(might(g.state, g.state.cards[attacker])).toBe(4);
    expect(might(g.state, g.state.cards[defender])).toBe(4);
  });
  it("uses copy-layer champion status on a Reflection token", () => {
    const mirror = "unl-200-219";
    const g = setup(
      {
        hand: [mirror],
        board: [{ cardId: champion }, { cardId: unit, location: "battlefield:0" }],
      },
      {},
      [amphitheater, "ogn-278-298"],
    );
    play(g, mirror, "p1:base", 0, "p1", [[g.id("p1", champion, "board")]]);
    const copy = g.id("p1", "unl-t06", "board");
    expect(definition(g.state.cards[copy]).champion).toBe(true);
    expect(might(g.state, g.state.cards[copy])).toBe(3);
    g.playerOne.move([copy], "battlefield:0");
    settle(g);
    expect(might(g.state, g.state.cards[copy])).toBe(4);
  });
});
