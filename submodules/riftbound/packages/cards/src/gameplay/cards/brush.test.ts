import { describe, expect, it } from "vitest";

import { might, keyword } from "../../../../engine/src/index.ts";

import { green, brush, unit, setup, end, choice, conquer } from "../testing/green-father-brush.ts";

describe("boosts both players", () => {
  it("boosts both players' eligible units without granting any Ganking", () => {
    const cat = "ogn-135-298",
      g = setup(
        { board: [{ cardId: cat }] },
        { board: [{ cardId: cat, location: "battlefield:0" }] },
        [brush, "ogn-278-298"],
      ),
      friendly = g.id("p1", cat, "board"),
      enemy = g.id("p2", cat, "board");
    g.playerOne.move([friendly], "battlefield:0");
    expect(might(g.state, g.state.cards[friendly])).toBe(4);
    expect(might(g.state, g.state.cards[enemy])).toBe(4);
    expect(keyword(g.state, g.state.cards[friendly], "ganking")).toBe(0);
  });
  it("lets the opponent swap Brush back when they conquer it", () => {
    const g = setup(
      { legend: green, board: [{ cardId: unit }] },
      { board: [{ cardId: "ogn-088-298" }] },
    );
    conquer(g);
    choice(g, green);
    end(g);
    const attacker = g.id("p2", "ogn-088-298", "board");
    g.playerTwo.move([attacker], "battlefield:0");
    for (let i = 0; i < 50; i++) {
      const state = g.state,
        p = state.prompt;
      if (p?.type === "targets") break;
      if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
      else if (p?.type === "orderTriggers") g.asPlayer(p.player).orderTriggers(p.ids);
      else if (state.showdown || state.chain.length) g.pass();
      else break;
    }
    expect(g.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    choice(g, brush);
    expect(g.state.battlefields[0]).toMatchObject({
      cardId: "ogn-278-298",
      owner: "p1",
      controller: "p2",
    });
    expect(g.state.cards[attacker]).toMatchObject({
      location: "battlefield:0",
      ready: false,
    });
  });
});
