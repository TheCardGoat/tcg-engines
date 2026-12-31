import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
import { ksante, unit, recruit, settle } from "../testing/ksante-dauntless.ts";

describe("K'Sante, Dauntless", () => {
  it.each([ksante, "rad-045a-167"])(
    "doubles Shield on attack for %s and expires at turn end",
    (cardId) => {
      const g = new RiftboundTestEngine(
          {
            p1: { board: [{ cardId }] },
            p2: { board: [{ cardId: recruit, location: "battlefield:0" }] },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        id = g.id("p1", cardId, "board");
      g.playerOne.move([id], "battlefield:0");
      settle(g);
      const action = { type: "chooseTargets" as const, targets: [[id]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(keyword(g.state, g.state.cards[id], "shield")).toBe(2);
      expect(might(g.state, g.state.cards[id])).toBe(4);
      g.pass();
      g.pass();
      for (let i = 0; i < 2; i++) {
        const p = g.state.prompt;
        if (p?.type === "damage") g.asPlayer(p.player).assignDamage(p.targets);
      }
      settle(g);
      g.playerOne.endTurn();
      expect(keyword(g.state, g.state.cards[id], "shield")).toBe(1);
    },
  );
  it("doubles Shield including an aura when defending", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: recruit }] },
          p2: {
            board: [
              { cardId: ksante, location: "battlefield:0" },
              { cardId: "rad-044-167", location: "battlefield:0" },
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      id = g.id("p2", ksante, "board");
    g.playerOne.move([g.id("p1", recruit, "board")], "battlefield:0");
    settle(g);
    g.playerTwo.chooseTargets([[id]]);
    settle(g);
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(6);
    expect(might(g.state, g.state.cards[id])).toBe(10);
  });
  it.each([
    ["rad-031-167", 6],
    [unit, 0],
  ] as const)("can choose another local ally %s", (ally, shield) => {
    const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: ksante }, { cardId: ally }] },
          p2: { board: [{ cardId: recruit, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      id = g.id("p1", ksante, "board"),
      target = g.id("p1", ally, "board");
    g.playerOne.move([id, target], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(keyword(g.state, g.state.cards[target], "shield")).toBe(shield);
    expect(keyword(g.state, g.state.cards[id], "shield")).toBe(1);
  });
  it("rejects enemy and distant targets", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: ksante }, { cardId: unit }] },
          p2: { board: [{ cardId: recruit, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      ),
      id = g.id("p1", ksante, "board");
    g.playerOne.move([id], "battlefield:0");
    settle(g);
    for (const target of [g.id("p1", unit, "board"), g.id("p2", recruit, "board")])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
  });
});
