import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { shadow, unit, settle } from "../testing/vendetta-temples.ts";

describe("Burns three on hold", () => {
  it("Burns three on hold but not conquest or the other player's turn", () => {
    const g = new RiftboundTestEngine(
      { p1: { board: [{ cardId: unit }], deck: Array(8).fill(unit) } },
      [shadow, "ogn-297-298"],
    );
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    for (let i = 0; i < 20 && g.state.showdown; i++) g.pass();
    settle(g);
    expect(g.state.players.p1.trash).toHaveLength(0);
    g.playerOne.endTurn();
    settle(g);
    expect(g.state.players.p1.trash).toHaveLength(0);
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.players.p1.trash).toHaveLength(3);
    expect(g.state.events.filter((e) => e.type === "trashed")).toHaveLength(3);
    expect(g.state.players.p2.trash).toHaveLength(0);
  });
});
