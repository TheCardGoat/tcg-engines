import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { herald, unit, big, resources, settle } from "../testing/radiance-order-foundations.ts";

describe("Herald of the Emperor", () => {
  it.each([false, true])("can set its own or another friendly unit's base Might: %s", (self) => {
    const g = new RiftboundTestEngine({
      p1: { hand: [herald], board: [...resources(), { cardId: big, buff: 1 }] },
      p2: { board: [{ cardId: unit }] },
    });
    g.energy("p1", 5);
    const source = g.id("p1", herald, "hand"),
      other = g.id("p1", big, "board");
    g.playerOne.play(source);
    settle(g);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
    const target = self ? source : other;
    g.playerOne.chooseTargets([[target]]);
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(self ? 5 : 6);
    g.playerOne.endTurn();
    settle(g);
    expect(might(g.state, g.state.cards[target])).toBe(self ? 3 : 9);
  });
});
