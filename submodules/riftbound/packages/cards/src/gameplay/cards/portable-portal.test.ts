import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
import { expectDeploy } from "../testing/keywords.ts";
import { portal, unit, rune, resources, settle } from "../testing/ksante-courageous-portal.ts";

describe("Portable Portal", () => {
  it("can only deploy to a battlefield and dies when an opponent holds it", () => {
    expectDeploy(portal, 2);
  });
  it.each(["p1", "p2"] as const)("can pay Body Power to ready a local %s unit", (player) => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [portal],
          board: [
            ...resources(),
            ...(player === "p1"
              ? [{ cardId: unit, location: "battlefield:0" as const, ready: false }]
              : []),
          ],
        },
        p2: {
          board: [
            ...(player === "p2"
              ? [{ cardId: unit, location: "battlefield:0" as const, ready: false }]
              : []),
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = Object.values(g.state.cards).find(
      (c) => c.controller === player && c.cardId === unit && c.location === "battlefield:0",
    )!.id;
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", portal, "hand"), { location: "battlefield:0" });
    settle(g);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    g.playerOne.expectFailure(action);
    const distant = Object.values(g.state.cards).find(
      (c) => c.cardId === unit && c.location === "battlefield:1",
    )!.id;
    g.power("p1", rune, 1);
    g.playerOne.expectFailure({ ...action, targets: [[distant]] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[target].ready).toBe(true);
  });
  it("can decline readying and grants only local friendly Ganking", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [portal],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }, { cardId: unit }],
        },
        p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const mover = Object.values(g.state.cards).find(
      (c) => c.controller === "p1" && c.cardId === unit && c.location === "battlefield:0",
    )!.id;
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", portal, "hand"), { location: "battlefield:0" });
    settle(g);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(keyword(g.state, g.state.cards[mover], "ganking")).toBe(1);
    for (const c of Object.values(g.state.cards).filter((c) => c.cardId === unit && c.id !== mover))
      expect(keyword(g.state, c, "ganking")).toBe(0);
    g.playerOne.move([mover], "battlefield:1");
    expect(g.state.cards[mover].location).toBe("battlefield:1");
    expect(keyword(g.state, g.state.cards[mover], "ganking")).toBe(0);
  });
});
