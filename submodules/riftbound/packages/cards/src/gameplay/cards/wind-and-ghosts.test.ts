import { describe, expect, it } from "vitest";

import {
  wind,
  unit,
  small,
  stupefy,
  settle,
  setup,
  fund,
} from "../testing/vendetta-chaos-removal.ts";

describe("Wind and Ghosts", () => {
  it.each([
    [small, "banished"],
    [unit, "hand"],
  ] as const)("resolves %s to %s", (card, zone) => {
    const g = setup();
    fund(g);
    const id = g.id("p2", card, "board");
    g.playerOne.play(g.id("p1", wind, "hand"), { targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].zone).toBe(zone);
    if (zone === "hand") expect(g.state.players.p2.hand).toContain(id);
  });
  it("rechecks Might after a reaction changes it from four to three", () => {
    const g = setup();
    fund(g);
    g.energy("p1", 1);
    const id = g.id("p2", unit, "board");
    g.playerOne.play(g.id("p1", wind, "hand"), { targets: [[id]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(g.id("p1", stupefy, "hand"), { targets: [[id]] });
    settle(g);
    expect(g.state.cards[id].zone).toBe("banished");
  });
  it("allows a friendly unit at a battlefield but rejects a unit at base", () => {
    const g = setup();
    fund(g);
    const id = g.id("p1", small, "board");
    const action = { type: "play" as const, card: g.id("p1", wind, "hand"), targets: [[id]] };
    g.playerOne.expectFailure(action);
    g.playerOne.move([id], "battlefield:0");
    settle(g);
    expect(g.state.showdown).toBeDefined();
    if (g.state.priority !== "p1") g.pass();
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[id].zone).toBe("banished");
  });
});
