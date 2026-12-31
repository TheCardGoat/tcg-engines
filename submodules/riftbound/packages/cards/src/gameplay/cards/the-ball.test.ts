import { describe, expect, it } from "vitest";

import {
  applyAction,
  definition,
  keyword,
  might,
  suggestedActions,
} from "../../../../engine/src/index.ts";

import {
  lady,
  ball,
  unit,
  big,
  setup,
  settle,
  nextMain,
  animate,
  fund,
  mode,
} from "../testing/lady-clockwork-ball.ts";

describe("The Ball", () => {
  it("plays to a battlefield and chooses to draw without becoming a unit", () => {
    const g = setup({ hand: [ball] });
    fund(g, ball);
    const target = g.id("p1", ball, "hand");
    g.playerOne.expectFailure({ type: "play", card: target, location: "p1:base" });
    g.playerOne.play(target, { location: "battlefield:0" });
    settle(g);
    const before = g.state.players.p1.hand.length;
    mode(g, 0);
    expect(g.state.players.p1.hand).toHaveLength(before + 1);
    expect(definition(g.state.cards[target]).kind).toBe("gear");
    g.playerOne.expectFailure({ type: "move", cards: [target], destination: "battlefield:1" });
  });
  it("deals two damage to every enemy unit here while leaving units elsewhere unaffected", () => {
    const g = setup(
      { hand: [ball] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    fund(g, ball);
    g.playerOne.play(g.id("p1", ball, "hand"), { location: "battlefield:0" });
    settle(g);
    mode(g, 1);
    for (const id of [...g.ids("p2", unit, "board"), g.id("p2", big, "board")])
      expect(g.state.cards[id].damage).toBe(g.state.cards[id].location === "battlefield:0" ? 2 : 0);
  });
  it("becomes a five-Might unit gear, moves between battlefields, triggers, and conquers", () => {
    const g = setup({
      legend: lady,
      board: [
        { cardId: ball, location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const target = g.id("p1", ball, "board");
    nextMain(g);
    animate(g, target);
    expect(might(g.state, g.state.cards[target])).toBe(5);
    expect(keyword(g.state, g.state.cards[target], "ganking")).toBe(1);
    const before = g.state.players.p1.points;
    const action = {
      type: "move" as const,
      cards: [target],
      destination: "battlefield:1" as const,
    };
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(action);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    mode(g, 0);
    if (g.state.showdown) {
      g.pass();
      g.pass();
      settle(g);
    }
    expect(g.state.cards[target].location).toBe("battlefield:1");
    expect(g.state.players.p1.points).toBe(before + 1);
  });
  it("dies to Deploy when an opponent holds its battlefield", () => {
    const g = setup(
      { board: [{ cardId: ball, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const target = g.id("p1", ball, "board");
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[target].zone).toBe("trash");
  });
});
