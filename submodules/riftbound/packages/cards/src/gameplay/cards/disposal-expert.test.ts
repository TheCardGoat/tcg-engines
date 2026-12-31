import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, keyword, might } from "../../../../engine/src/index.ts";
import { expert, unit, gear, resources, settle } from "../testing/radiance-chaos-early.ts";

describe("Disposal Expert", () => {
  it.each(["none", "unit", "gear", "enemy"] as const)("ready entry with other %s", (other) => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [expert],
        board: [
          ...resources(),
          ...(other === "unit" ? [{ cardId: unit }] : other === "gear" ? [{ cardId: gear }] : []),
        ],
      },
      p2: { board: other === "enemy" ? [{ cardId: unit }] : [] },
    });
    g.energy("p1", 4);
    const id = g.id("p1", expert, "hand");
    g.playerOne.play(id);
    settle(g);
    expect(g.state.cards[id].ready).toBe(other !== "unit");
    expect(keyword(g.state, g.state.cards[id], "disarm")).toBe(2);
  });
  it("Disarms a local enemy on attack", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: expert }] },
        p2: {
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:1" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const enemies = g.ids("p2", unit, "board"),
      target = enemies.find((id) => g.state.cards[id].location === "battlefield:0")!;
    g.playerOne.move([g.id("p1", expert, "board")], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(2);
    expect(might(g.state, g.state.cards[enemies.find((id) => id !== target)!])).toBe(4);
  });
});
