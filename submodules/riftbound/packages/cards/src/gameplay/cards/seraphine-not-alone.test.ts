import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import {
  sera,
  unit,
  recruit,
  rune,
  resources,
  settle,
} from "../testing/radiance-lockup-mordekaiser-seraphine.ts";

describe("Seraphine, Not Alone", () => {
  it.each([sera, "rad-138a-167", "rad-sp5-005"])(
    "plays exactly one exhausted Recruit on entry: %s",
    (printing) => {
      const g = new RiftboundTestEngine({ p1: { hand: [printing], board: resources() } });
      g.energy("p1", 5);
      g.power("p1", rune);
      g.playerOne.play(g.id("p1", printing, "hand"));
      settle(g);
      const token = g.id("p1", recruit, "board");
      expect(g.ids("p1", recruit, "board")).toHaveLength(1);
      expect(g.state.cards[token]).toMatchObject({ ready: false, location: "p1:base" });
      expect(might(g.state, g.state.cards[g.id("p1", printing, "board")])).toBe(2);
    },
  );
  it("counts only other exhausted friendly units dynamically and adds a Recruit when exhausted", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: ["rad-134-167"],
          board: [
            ...resources(),
            { cardId: sera },
            { cardId: unit, ready: false },
            { cardId: unit, ready: false, location: "battlefield:1" },
            { cardId: "unl-t05", ready: false },
          ],
        },
        p2: { board: [{ cardId: unit, ready: false }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", sera);
    expect(might(g.state, g.state.cards[source])).toBe(3);
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    expect(might(g.state, g.state.cards[source])).toBe(4);
    if (g.state.showdown) {
      g.pass();
      g.pass();
      settle(g);
    }
    g.energy("p1", 7);
    g.power("p1", rune);
    g.playerOne.play(g.id("p1", "rad-134-167", "hand"));
    settle(g);
    expect(might(g.state, g.state.cards[source])).toBe(4);
    expect(g.ids("p1", recruit, "board")).toHaveLength(1);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[source])).toBe(1);
  });
  it("triggers again after readying and becoming exhausted a second time in one turn", () => {
    const g = new RiftboundTestEngine(
      { p1: { hand: ["rad-134-167"], board: [...resources(), { cardId: sera }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", sera);
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    if (g.state.showdown) {
      g.pass();
      g.pass();
      settle(g);
    }
    g.energy("p1", 7);
    g.power("p1", rune);
    g.playerOne.play(g.id("p1", "rad-134-167", "hand"));
    settle(g);
    const action = { type: "move" as const, cards: [source], destination: "p1:base" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.ids("p1", recruit, "board")).toHaveLength(2);
    expect(might(g.state, g.state.cards[source])).toBe(5);
  });
});
