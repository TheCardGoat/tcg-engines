import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  exemplar,
  unit,
  deploy,
  equipment,
  rune,
  setup,
  settle,
  fund,
  play,
} from "../testing/exemplar-demacian-standard.ts";

describe("Exemplar of Demacia", () => {
  it.each([exemplar, "rad-176-167"])(
    "pays exhaustion and universal Power before moving a friendly unit: %s",
    (printing) => {
      const g = setup({
        legend: printing,
        hand: [deploy],
        board: [{ cardId: unit, ready: false }],
      });
      const source = g.id("p1", printing, "legend"),
        ally = g.id("p1", unit, "board");
      const gear = play(g, deploy, "battlefield:1");
      expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1", candidates: [[ally]] });
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[ally]] });
      expect(g.state).toEqual(before);
      g.power("p1", rune, 1);
      const action = { type: "chooseTargets" as const, targets: [[ally]] };
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.state.cards[source].ready).toBe(false);
      expect(g.state.players.p1.power.fury).toBe(0);
      expect(g.state.cards[ally].location).toBe("p1:base");
      settle(g);
      expect(g.state.cards[ally]).toMatchObject({ location: "battlefield:1", ready: false });
      expect(g.state.cards[gear].zone).toBe("board");
    },
  );
  it("can decline without paying or exhausting", () => {
    const g = setup({ legend: exemplar, hand: [deploy], board: [{ cardId: unit }] });
    const source = g.id("p1", exemplar, "legend"),
      ally = g.id("p1", unit, "board");
    play(g, deploy, "battlefield:0");
    g.power("p1", rune, 1);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(g.state.cards[source].ready).toBe(true);
    expect(g.state.players.p1.power.fury).toBe(1);
    expect(g.state.cards[ally].location).toBe("p1:base");
  });
  it("filters non-Deploy gear, units, and opposing Deploy plays", () => {
    const g = setup(
      { legend: exemplar, hand: [equipment, unit], board: [{ cardId: unit }] },
      { hand: [deploy] },
    );
    play(g, equipment);
    expect(g.state.prompt).toBeUndefined();
    play(g, unit);
    expect(g.state.prompt).toBeUndefined();
    g.playerOne.endTurn();
    settle(g);
    play(g, deploy, "battlefield:0", "p2");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.cards[g.id("p1", exemplar, "legend")].ready).toBe(true);
  });
  it("ignores friendly units already at the played gear's battlefield", () => {
    const g = setup({
      legend: exemplar,
      hand: [deploy],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    play(g, deploy, "battlefield:0");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.cards[g.id("p1", exemplar, "legend")].ready).toBe(true);
  });
  it("cannot pay a second trigger while the legend remains exhausted", () => {
    const g = setup({
      legend: exemplar,
      hand: [deploy, deploy],
      board: [{ cardId: unit }, { cardId: unit }],
    });
    const [first, second] = g.ids("p1", unit, "board");
    play(g, deploy, "battlefield:0");
    g.power("p1", rune, 1);
    g.playerOne.chooseTargets([[first]]);
    settle(g);
    for (let i = 0; i < 10 && g.state.showdown; i++) {
      g.pass();
      settle(g);
    }
    play(g, deploy, "battlefield:1");
    g.power("p1", rune, 1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[second]] });
    expect(g.state).toEqual(before);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(g.state.cards[second].location).toBe("p1:base");
  });
  it("does not move a returned target's later incarnation after costs were paid", () => {
    const g = setup({ legend: exemplar, hand: [deploy, "ogn-104-298"], board: [{ cardId: unit }] });
    const ally = g.id("p1", unit, "board");
    play(g, deploy, "battlefield:1");
    g.power("p1", rune, 1);
    g.playerOne.chooseTargets([[ally]]);
    fund(g, "ogn-104-298");
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[ally]] });
    settle(g);
    expect(g.state.cards[ally].zone).toBe("hand");
    expect(g.state.cards[g.id("p1", exemplar, "legend")].ready).toBe(false);
    expect(g.state.players.p1.power.fury).toBe(0);
    fund(g, unit);
    g.playerOne.play(ally);
    settle(g);
    expect(g.state.cards[ally].location).toBe("p1:base");
  });
});
