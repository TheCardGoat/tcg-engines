import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "./index.ts";
const temple = "ven-159-166",
  shadow = "ven-165-166",
  legend = "ven-147-166",
  unit = "ogn-219-298",
  tank = "sfd-055-221",
  flash = "ogs-011-024",
  rune = "ogn-042-298";

describe("Vendetta Temples", () => {
  it.each(["p1", "p2"] as const)("gives %s's Tank exactly +1 Might here", (player) => {
    const g = new RiftboundTestEngine(
      {
        [player]: {
          board: [
            { cardId: tank, location: "battlefield:0" },
            { cardId: tank },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      },
      [temple, "ogn-297-298"],
    );
    const tanks = Object.values(g.state.cards).filter((c) => c.cardId === tank);
    const here = tanks.find((c) => c.location === "battlefield:0")!,
      base = tanks.find((c) => c.location !== "battlefield:0")!;
    expect(might(g.state, here)).toBe(might(g.state, base) + 1);
    expect(g.might(g.id(player, unit, "board"))).toBe(4);
  });
  it("adds and removes the bonus with temporarily granted Tank", () => {
    const g = new RiftboundTestEngine(
        { p1: { legend, board: [{ cardId: unit, location: "battlefield:0" }] } },
        [temple, "ogn-297-298"],
      ),
      id = g.id("p1", unit, "board");
    g.playerOne.activate(g.id("p1", legend, "legend"), 0, { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(5);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(4);
  });
  it("removes the location bonus when a Tank moves to base", () => {
    const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [flash],
            board: [
              { cardId: tank, location: "battlefield:0" },
              { cardId: rune },
              { cardId: rune },
            ],
          },
        },
        [temple, "ogn-297-298"],
      ),
      id = g.id("p1", tank, "board"),
      before = g.might(id);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).location).toBe("p1:base");
    expect(g.might(id)).toBe(before - 1);
  });
  it("Burns three on hold but not conquest or the other player's turn", () => {
    const g = new RiftboundTestEngine(
      { p1: { board: [{ cardId: unit }], deck: Array(8).fill(unit) } },
      [shadow, "ogn-297-298"],
    );
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    for (let i = 0; i < 20 && g.state.showdown; i++) g.pass();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.trash).toHaveLength(0);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.trash).toHaveLength(0);
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.trash).toHaveLength(3);
    expect(g.state.events.filter((e) => e.type === "trashed")).toHaveLength(3);
    expect(g.playerTwo.state.trash).toHaveLength(0);
  });
});
