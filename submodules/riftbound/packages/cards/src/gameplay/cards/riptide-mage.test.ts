import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { mage, unit, rune, resources, settle } from "../testing/radiance-mind-dynamics.ts";

describe("Riptide Mage", () => {
  it.each([false, true])("reduces an enemy for the turn, with Accelerate %s", (accelerate) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [mage], board: resources() },
      p2: { board: [{ cardId: unit }] },
    });
    const target = g.id("p2", unit, "board");
    g.energy("p1", accelerate ? 5 : 4);
    g.power("p1", rune, accelerate ? 2 : 1);
    g.playerOne.play(g.id("p1", mage, "hand"), { accelerate });
    settle(g);
    const id = g.id("p1", mage, "board");
    expect(g.state.cards[id].ready).toBe(accelerate);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(1);
    g.playerOne.endTurn();
    expect(might(g.state, g.state.cards[target])).toBe(4);
  });
});
