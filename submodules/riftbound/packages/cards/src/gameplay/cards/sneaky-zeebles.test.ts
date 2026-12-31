import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { zeebles, settle } from "../testing/radiance-body-units.ts";

describe("Sneaky Zeebles", () => {
  it("adds universal Power immediately on conquest, but not hold", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: zeebles }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    g.playerOne.move([g.id("p1", zeebles, "board")], "battlefield:0");
    g.pass();
    g.pass();
    settle(g);
    expect(g.state.players.p1.power.universal).toBe(1);
    expect(g.state.chain).toHaveLength(0);
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.players.p1.power.universal ?? 0).toBe(0);
  });
});
