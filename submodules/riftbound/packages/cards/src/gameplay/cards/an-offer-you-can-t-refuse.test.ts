import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { offer, gear, gold, resources, settle } from "../testing/radiance-offer-shade-guardian.ts";

describe("An Offer You Can't Refuse", () => {
  it.each(["own", "enemy", "borrowed"] as const)(
    "compensates the destroyed %s gear's controller",
    (kind) => {
      const g = new RiftboundTestEngine({
        p1: {
          hand: [offer],
          board: [
            ...resources(),
            ...(kind !== "enemy"
              ? [{ cardId: gear, owner: kind === "borrowed" ? ("p2" as const) : ("p1" as const) }]
              : []),
          ],
        },
        p2: { board: kind === "enemy" ? [{ cardId: gear }] : [] },
      });
      const controller = kind === "enemy" ? "p2" : "p1",
        target = g.id(controller, gear, "board");
      g.energy("p1", 2);
      const action = {
        type: "play" as const,
        card: g.id("p1", offer, "hand"),
        targets: [[target]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[target].zone).toBe("trash");
      const ids = g.ids(controller, gold, "board");
      expect(ids).toHaveLength(1);
      expect(g.state.cards[ids[0]]).toMatchObject({
        owner: controller,
        controller,
        location: `${controller}:base`,
        ready: false,
      });
      expect(g.ids(controller === "p1" ? "p2" : "p1", gold, "board")).toHaveLength(0);
    },
  );
  it("does not compensate a gear that leaves before resolution", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [offer], board: resources() },
      p2: { board: [{ cardId: gold }] },
    });
    const target = g.id("p2", gold, "board");
    g.energy("p1", 2);
    g.playerOne.play(g.id("p1", offer, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.activate(target, 0, { costs: [[target]] });
    settle(g);
    expect(g.ids("p2", gold, "board")).toHaveLength(0);
  });
});
