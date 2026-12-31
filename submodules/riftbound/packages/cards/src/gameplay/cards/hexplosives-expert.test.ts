import { describe, expect, it } from "vitest";

import { applyAction } from "../../../../engine/src/index.ts";

import { ziggs, bomb, order, setup, settle } from "../testing/radiance-ekko-ziggs-legends.ts";

describe("Hexplosives Expert", () => {
  it.each([
    [ziggs, "battlefield:0"],
    [ziggs, "battlefield:1"],
    ["rad-169-167", "battlefield:0"],
    ["rad-169-167", "battlefield:1"],
  ] as const)("pays universal Power and plays one Bomb: %s at %s", (printing, location) => {
    const g = setup({ legend: printing });
    const source = g.id("p1", printing, "legend");
    g.energy("p1", 1);
    g.power("p1", order);
    g.playerOne.activate(source, 0);
    settle(g);
    expect(g.state.cards[source].ready).toBe(false);
    expect(g.state.prompt).toMatchObject({ type: "token", cardId: bomb });
    g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
    const action = { type: "chooseLocation" as const, location };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[g.id("p1", bomb, "board")]).toMatchObject({ location, ready: true });
    g.playerOne.expectFailure({ type: "activate", card: source, ability: 0 });
  });
});
