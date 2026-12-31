import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { herd, unit, rune, resources, settle } from "../testing/radiance-avalanche-swarm-herd.ts";

describe("Elnuk Herd", () => {
  it.each([false, true])(
    "gives another friendly unit temporary Might and recycles only from Hidden: %s",
    (hidden) => {
      const g = new RiftboundTestEngine(
          {
            p1: {
              hand: [herd],
              board: [...resources(), { cardId: unit, location: "battlefield:0" }],
            },
          },
          ["ogn-278-298", "ogn-278-298"],
        ),
        id = g.id("p1", herd, "hand"),
        target = g.id("p1", unit, "board");
      if (hidden) {
        g.power("p1", rune, 1);
        g.playerOne.hide(id, "battlefield:0");
        g.playerOne.endTurn();
        g.playerTwo.endTurn();
      } else g.energy("p1", 6);
      g.playerOne.play(id);
      settle(g);
      expect(g.state.cards[id].zone).toBe("board");
      expect(g.attempt("p1", { type: "chooseTargets", targets: [[id]] }).ok).toBe(true);
      const action = { type: "chooseTargets" as const, targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(might(g.state, g.state.cards[target])).toBe(7);
      expect(g.state.cards[id].zone).toBe(hidden ? "deck" : "board");
      g.playerOne.endTurn();
      expect(might(g.state, g.state.cards[target])).toBe(4);
    },
  );
  it("can choose itself for its play trigger", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [herd], board: resources() } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    g.energy("p1", 6);
    const id = g.id("p1", herd, "hand");
    g.playerOne.play(id);
    settle(g);
    const before = might(g.state, g.state.cards[id]);
    g.playerOne.chooseTargets([[id]]);
    settle(g);
    expect(might(g.state, g.state.cards[id])).toBe(before + 3);
  });
});
