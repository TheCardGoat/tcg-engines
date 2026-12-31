import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { legend, unit, settle } from "../testing/vendetta-order-effects.ts";

describe("activates in a showdown", () => {
  it("activates in a showdown and requires the new Tank to take damage first", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { legend, board: [{ cardId: unit }, { cardId: "ogn-044-298" }] },
        p2: { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-297-298"],
    );
    const tank = g.id("p1", "ogn-044-298", "board"),
      ally = g.id("p1", unit, "board"),
      defender = g.id("p2", "ogn-088-298", "board");
    g.playerOne.move([tank, ally], "battlefield:0");
    g.playerOne.activate(g.id("p1", legend, "legend"), 0, { targets: [[tank]] });
    settle(g);
    for (let i = 0; i < 20 && !g.state.prompt; i++) g.pass();
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p1" });
    g.playerOne.assignDamage([defender]);
    g.playerTwo.expectFailure({ type: "assignDamage", order: [ally, tank] });
    g.playerTwo.assignDamage([tank, ally]);
    expect(g.state.cards[tank].zone).toBe("trash");
  });
});
