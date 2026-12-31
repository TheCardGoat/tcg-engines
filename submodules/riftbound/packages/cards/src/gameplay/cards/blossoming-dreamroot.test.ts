import { describe, expect, it } from "vitest";
import { expectDeploy } from "../testing/keywords.ts";

import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { root, big, small, settle } from "../testing/radiance-observers.ts";

describe("Blossoming Dreamroot", () => {
  it("obeys Deploy when played and held by an opponent", () => {
    expectDeploy("rad-024-167", 2);
  });
  it.each([
    ["battlefield:0", true, 1],
    ["battlefield:1", true, 0],
    ["battlefield:0", false, 0],
  ] as const)("draws only for a friendly win here (%s, %s)", (location, win, draws) => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: root, location }, { cardId: win ? big : small }] },
        p2: { board: [{ cardId: win ? small : big, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.move([g.id("p1", win ? big : small, "board")], "battlefield:0");
    settle(g);
    g.pass();
    g.pass();
    for (let i = 0; i < 2; i++) {
      const p = g.state.prompt;
      if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
    }
    if (g.state.chain.length)
      expect(
        applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
      ).toBe(true);
    settle(g);
    expect(g.state.players.p1.hand).toHaveLength(draws);
    expect(g.state.cards[g.id("p1", root, "board")].location).toBe(location);
  });
});
