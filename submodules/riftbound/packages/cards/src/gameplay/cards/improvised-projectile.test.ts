import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import {
  projectile,
  unit,
  gear,
  rune,
  resources,
  settle,
} from "../testing/radiance-mind-dynamics.ts";

describe("Improvised Projectile", () => {
  it("uses friendly gear Energy without sacrificing it", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [projectile], board: [...resources(), { cardId: gear }] },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }, { cardId: gear }] },
    });
    const source = g.id("p1", gear, "board"),
      target = g.id("p2", unit, "board");
    g.energy("p1", 3);
    g.power("p1", rune, 1);
    const action = {
      type: "play" as const,
      card: g.id("p1", projectile, "hand"),
      targets: [[source], [target]],
    };
    g.playerOne.expectFailure({ ...action, targets: [[g.id("p2", gear, "board")], [target]] });
    g.act("p1", action);
    settle(g);
    expect(g.state.cards[target].damage).toBe(1);
    expect(g.state.cards[source].zone).toBe("board");
  });
});
