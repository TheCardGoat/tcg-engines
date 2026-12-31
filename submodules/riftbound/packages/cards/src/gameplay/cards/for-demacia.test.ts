import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
import { demacia, unit, big, resources, settle } from "../testing/radiance-order-foundations.ts";

describe("For Demacia!", () => {
  it("reacts during combat and grants Shield only to friendly units at the chosen field", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit }] },
        p2: {
          hand: [demacia],
          board: [
            ...resources(),
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const attacker = g.id("p1", unit, "board"),
      defender = g
        .ids("p2", unit, "board")
        .find((id) => g.state.cards[id].location === "battlefield:0")!,
      other = g.ids("p2", unit, "board").find((id) => id !== defender)!;
    g.playerOne.move([attacker], "battlefield:0");
    settle(g);
    if (g.state.priority !== "p2") g.pass();
    g.energy("p2", 3);
    const action = {
      type: "play" as const,
      card: g.id("p2", demacia, "hand"),
      targets: [["battlefield:0"]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    settle(g);
    expect(keyword(g.state, g.state.cards[defender], "shield")).toBe(2);
    expect(might(g.state, g.state.cards[defender])).toBe(6);
    expect(keyword(g.state, g.state.cards[attacker], "shield")).toBe(0);
    expect(keyword(g.state, g.state.cards[other], "shield")).toBe(0);
  });
  it("expires at turn end and does not grant Shield to later arrivals", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [demacia],
          board: [...resources(), { cardId: unit, location: "battlefield:0" }, { cardId: big }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const local = g.id("p1", unit, "board"),
      later = g.id("p1", big, "board");
    g.energy("p1", 3);
    g.playerOne.play(g.id("p1", demacia, "hand"), { targets: [["battlefield:0"]] });
    settle(g);
    g.playerOne.move([later], "battlefield:0");
    settle(g);
    expect(keyword(g.state, g.state.cards[later], "shield")).toBe(0);
    expect(keyword(g.state, g.state.cards[local], "shield")).toBe(2);
    g.playerOne.endTurn();
    settle(g);
    expect(keyword(g.state, g.state.cards[local], "shield")).toBe(0);
  });
});
