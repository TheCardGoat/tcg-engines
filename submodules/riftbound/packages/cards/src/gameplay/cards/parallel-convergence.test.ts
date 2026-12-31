import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { spell, unit, rune, resources, settle } from "../testing/radiance-mind-support.ts";

describe("Parallel Convergence", () => {
  it("returns a friendly unit as a cost then deals 5 at a battlefield", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [spell], board: [{ cardId: unit }, ...resources()] },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
    });
    const payment = g.id("p1", unit, "board"),
      target = g.id("p2", unit, "board");
    g.energy("p1", 2);
    g.power("p1", rune, 1);
    const action = {
      type: "play" as const,
      card: g.id("p1", spell, "hand"),
      costs: [[payment]],
      targets: [[target]],
    };
    g.playerOne.expectFailure({ ...action, costs: [] });
    g.playerOne.expectFailure({ ...action, costs: [[target]] });
    g.playerOne.expectFailure({ ...action, targets: [[payment]] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.state.cards[payment].zone).toBe("hand");
    expect(g.state.cards[target].zone).toBe("board");
    settle(g);
    expect(g.state.cards[target].zone).toBe("trash");
  });
});
