import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  survivor,
  shrine,
  unit,
  resources,
  settle,
} from "../testing/staunch-survivor-titanic-shrine.ts";

describe("Titanic Shrine", () => {
  it.each([
    [undefined, "p1", true],
    [survivor, "p1", true],
    [survivor, "p2", true],
    [unit, "p2", false],
    ["ogn-049-298", "p1", false],
  ] as const)(
    "requires strictly greater Might than all other units: %s %s",
    (other, owner, qualifies) => {
      const g = new RiftboundTestEngine({
          p1: {
            hand: [unit],
            board: [
              ...resources(),
              { cardId: shrine },
              ...(other && owner === "p1" ? [{ cardId: other }] : []),
            ],
          },
          p2: { board: other && owner === "p2" ? [{ cardId: other }] : [] },
        }),
        source = g.id("p1", shrine, "board");
      g.energy("p1", 4);
      g.playerOne.play(g.id("p1", unit, "hand"));
      settle(g);
      if (qualifies) {
        expect(g.state.prompt?.type).toBe("targets");
        const action = { type: "chooseTargets" as const, targets: [] };
        expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
        g.act("p1", action);
        settle(g);
      }
      expect(g.state.players.p1.hand).toHaveLength(qualifies ? 1 : 0);
      expect(g.state.cards[source].ready).toBe(!qualifies);
    },
  );
  it("cannot pay its exhaust cost a second time while exhausted", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [unit, "rad-077-167"], board: [...resources(), { cardId: shrine }] },
    });
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", unit, "hand"));
    settle(g);
    g.playerOne.chooseTargets([]);
    settle(g);
    g.energy("p1", 9);
    g.playerOne.play(g.id("p1", "rad-077-167", "hand"));
    settle(g);
    if (g.state.prompt?.type === "targets") {
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
      g.playerOne.chooseTargets([], { payCost: false });
      settle(g);
    }
    expect(g.state.players.p1.hand).toHaveLength(1);
  });
});
