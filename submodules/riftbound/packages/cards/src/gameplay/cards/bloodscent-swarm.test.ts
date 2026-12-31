import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { swarm, unit, rune, resources, settle } from "../testing/radiance-avalanche-swarm-herd.ts";

describe("Bloodscent Swarm", () => {
  it.each([0, 1, 2])("costs two less for each of %s conquests this turn", (conquests) => {
    const g = new RiftboundTestEngine(
        { p1: { hand: [swarm], board: [...resources(), { cardId: unit }, { cardId: unit }] } },
        ["ogn-278-298", "ogn-278-298"],
      ),
      ids = g.ids("p1", unit, "board");
    for (let i = 0; i < conquests; i++) {
      g.playerOne.move([ids[i]], i === 0 ? "battlefield:0" : "battlefield:1");
      g.pass();
      g.pass();
      settle(g);
    }
    const cost = 8 - 2 * conquests;
    g.energy("p1", cost - 1);
    g.power("p1", rune, 2);
    const action = { type: "play" as const, card: g.id("p1", swarm, "hand") };
    g.playerOne.expectFailure(action);
    g.energy("p1", 1);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.state.players.p1.energy).toBe(0);
  });
  it("does not discount merely holding control from an earlier turn", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [swarm], board: [...resources(), { cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.energy("p1", 6);
    g.power("p1", rune, 2);
    g.playerOne.expectFailure({ type: "play", card: g.id("p1", swarm, "hand") });
  });
});
