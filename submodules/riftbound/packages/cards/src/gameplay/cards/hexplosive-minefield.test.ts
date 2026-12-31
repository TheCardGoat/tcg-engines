import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import { mines, bomb, big, setup, settle, fund } from "../testing/radiance-ekko-ziggs-legends.ts";

describe("Hexplosive Minefield", () => {
  it("remembers only the selected kills through cascading Bomb deaths and respawns them together", () => {
    const g = setup(
      {
        hand: [mines],
        board: Array.from({ length: 3 }, () => ({
          cardId: bomb,
          location: "battlefield:0" as const,
        })),
      },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    const original = g.ids("p1", bomb, "board"),
      enemy = g.id("p2", big);
    fund(g, mines);
    g.playerOne.play(g.id("p1", mines, "hand"), { targets: [original.slice(0, 2)] });
    settle(g);
    for (let i = 0; i < 8 && g.state.prompt; i++) {
      expect(g.state.prompt.type).toBe("targets");
      g.playerOne.chooseTargets([[enemy]]);
      settle(g);
    }
    expect(original.every((id) => g.state.cards[id].zone === "removed")).toBe(true);
    expect(g.state.cards[enemy].damage).toBe(6);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "token", amount: 2 });
    const action = { type: "chooseLocation" as const, location: "battlefield:1" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    const spawned = g.ids("p1", bomb, "board");
    expect(spawned).toHaveLength(2);
    expect(spawned.every((id) => g.state.cards[id].location === "battlefield:1")).toBe(true);
  });
  it("allows zero and does not offer a token location at turn end", () => {
    const g = setup({ hand: [mines] });
    fund(g, mines);
    g.playerOne.play(g.id("p1", mines, "hand"), { targets: [[]] });
    settle(g);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", bomb, "board")).toHaveLength(0);
  });
  it("does not count a targeted Bomb banished in response", () => {
    const g = setup({
      hand: [mines, "rad-124-167"],
      board: [
        { cardId: "rad-063-167" },
        { cardId: bomb, location: "battlefield:0" },
        { cardId: bomb, location: "battlefield:0" },
      ],
    });
    const original = g.ids("p1", bomb, "board");
    g.playerOne.move([g.id("p1", "rad-063-167")], "battlefield:0");
    settle(g);
    if (g.state.priority !== "p1") g.pass();
    fund(g, mines);
    g.playerOne.play(g.id("p1", mines, "hand"), { targets: [original] });
    fund(g, "rad-124-167");
    g.playerOne.play(g.id("p1", "rad-124-167", "hand"), { targets: [[original[0]]] });
    settle(g);
    if (g.state.showdown) {
      g.pass();
      g.pass();
      settle(g);
    }
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.prompt).toMatchObject({ type: "token", amount: 1 });
    g.playerOne.chooseLocation("battlefield:1");
    settle(g);
    expect(g.ids("p1", bomb, "board")).toHaveLength(1);
  });
});
