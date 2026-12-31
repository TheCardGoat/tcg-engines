import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import {
  mord,
  unit,
  big,
  rune,
  resources,
  settle,
} from "../testing/radiance-lockup-mordekaiser-seraphine.ts";

describe("Mordekaiser, Dominating", () => {
  it.each([mord, "rad-137a-167"])(
    "discards during finalization and kills a chosen gear: %s",
    (printing) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [printing, unit], board: resources() },
        p2: { board: [{ cardId: "unl-t05" }] },
      });
      g.energy("p1", 9);
      g.power("p1", rune, 2);
      g.playerOne.play(g.id("p1", printing, "hand"));
      settle(g);
      const payment = g.id("p1", unit, "hand"),
        target = g.id("p2", "unl-t05");
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]], payCost: true });
      const action = {
        type: "chooseTargets" as const,
        targets: [[target]],
        payCost: true,
        costs: [[payment]],
      };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.state.cards[payment].zone).toBe("trash");
      expect(g.state.cards[target].zone).toBe("board");
      settle(g);
      expect(g.state.cards[target].zone).toBe("removed");
    },
  );
  it("discards to kill an enemy unit when attacking", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [unit], board: [{ cardId: mord }] },
        p2: { board: [{ cardId: big, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", mord),
      target = g.id("p2", big),
      payment = g.id("p1", unit, "hand");
    g.playerOne.move([source], "battlefield:0");
    settle(g);
    g.playerOne.chooseTargets([[target]], { costs: [[payment]], payCost: true });
    settle(g);
    expect(g.state.cards[target].zone).toBe("trash");
    expect(g.state.cards[payment].zone).toBe("trash");
  });
  it("allows declining without discarding", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [mord, unit], board: resources() } });
    g.energy("p1", 9);
    g.power("p1", rune, 2);
    g.playerOne.play(g.id("p1", mord, "hand"));
    settle(g);
    g.playerOne.chooseTargets([], { payCost: false });
    settle(g);
    expect(g.ids("p1", unit, "hand")).toHaveLength(1);
    expect(g.ids("p1", mord, "board")).toHaveLength(1);
  });
});
