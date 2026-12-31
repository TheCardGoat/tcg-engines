import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { lulu, unit, settle } from "../testing/radiance-trap-evelynn-lulu.ts";

describe("Lulu, Whimsical", () => {
  it.each(["p1", "p2"] as const)(
    "sets another %s unit's base Might, preserving buffs and expiring",
    (player) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            board: [
              { cardId: lulu },
              ...(player === "p1" ? [{ cardId: "rad-067-167", buff: 1 }] : []),
            ],
          },
          p2: { board: player === "p2" ? [{ cardId: "rad-067-167", buff: 1 }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = g.id("p1", lulu, "board"),
        target = g.id(player, "rad-067-167", "board");
      g.playerOne.move([source], "battlefield:0");
      settle(g);
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[source]] });
      const action = { type: "chooseTargets" as const, targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[target].baseMightThisTurn).toBe(4);
      expect(might(g.state, g.state.cards[target])).toBe(5);
      while (g.state.showdown) g.pass();
      g.playerOne.endTurn();
      settle(g);
      expect(g.state.cards[target].baseMightThisTurn).toBeUndefined();
      expect(might(g.state, g.state.cards[target])).toBe(9);
    },
  );
  it("may decline and does not affect its own base Might", () => {
    const g = new RiftboundTestEngine({ p1: { board: [{ cardId: lulu }, { cardId: unit }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    const source = g.id("p1", lulu, "board");
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(might(g.state, g.state.cards[source])).toBe(3);
    expect(g.state.cards[g.id("p1", unit, "board")].baseMightThisTurn).toBeUndefined();
  });
});
