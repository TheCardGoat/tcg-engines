import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  ekko,
  small,
  unit,
  setup,
  settle,
  fund,
  prime,
} from "../testing/radiance-ekko-ziggs-legends.ts";

describe("Boy Who Shattered Time", () => {
  it.each([ekko, "rad-168-167"])(
    "keeps its benefit through a spell, discounts only the next unit, and grants its end kill: %s",
    (printing) => {
      const g = setup({
        legend: printing,
        hand: [small, small, "ogn-104-298"],
        board: [{ cardId: unit }],
      });
      prime(g, printing);
      fund(g, "ogn-104-298");
      g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), {
        targets: [[g.id("p1", unit, "board")]],
      });
      settle(g);
      expect(g.state.players.p1.nextUnitPlays).toHaveLength(1);
      const first = g.ids("p1", small, "hand")[0],
        second = g.ids("p1", small, "hand")[1];
      g.energy("p1", 1);
      const action = { type: "play" as const, card: first };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
      expect(g.state.cards[first].grantedTriggers).toHaveLength(1);
      g.playerOne.expectFailure({ type: "play", card: second });
      fund(g, small);
      g.playerOne.play(second);
      settle(g);
      g.playerOne.endTurn();
      settle(g);
      expect(g.state.cards[first].zone).toBe("trash");
      expect(g.state.cards[second].zone).toBe("board");
    },
  );
  it("does not retain the granted kill after returning and replaying the unit", () => {
    const g = setup({ legend: ekko, hand: [small, "ogn-104-298"] });
    prime(g);
    const target = g.id("p1", small, "hand");
    g.energy("p1", 1);
    g.playerOne.play(target);
    settle(g);
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[target]] });
    settle(g);
    fund(g, small);
    g.playerOne.play(target);
    settle(g);
    expect(g.state.cards[target].grantedTriggers ?? []).toHaveLength(0);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.cards[target].zone).toBe("board");
  });
  it("expires unused benefits at turn end", () => {
    const g = setup({ legend: ekko, hand: [small] });
    prime(g);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.players.p1.nextUnitPlays).toBeUndefined();
    g.playerTwo.endTurn();
    settle(g);
    g.energy("p1", 1);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", small, "hand") });
  });
  it("applies to a unit token and does not follow that token out of play", () => {
    const g = setup({ legend: ekko, hand: ["rad-127-167"] });
    prime(g);
    fund(g, "rad-127-167");
    g.playerOne.play(g.id("p1", "rad-127-167", "hand"));
    settle(g);
    const tokens = g.ids("p1", "ogn-271-298", "board");
    expect(tokens).toHaveLength(2);
    expect(tokens.filter((id) => g.state.cards[id].grantedTriggers?.length)).toHaveLength(1);
    g.playerOne.endTurn();
    settle(g);
    expect(tokens.filter((id) => g.state.cards[id].zone === "board")).toHaveLength(1);
  });
});
