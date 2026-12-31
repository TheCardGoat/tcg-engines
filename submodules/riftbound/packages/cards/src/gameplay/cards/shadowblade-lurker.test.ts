import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const lurker = "ven-096-166",
  rune = "ogn-166-298",
  unit = "ogn-219-298";
function setup(count: number, enemy = 0) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [lurker, lurker],
        trash: [...Array(count).fill(lurker), unit],
        board: [{ cardId: lurker }, ...Array.from({ length: 7 }, () => ({ cardId: rune }))],
      },
      p2: { trash: Array(enemy).fill(lurker) },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
describe("Shadowblade Lurker", () => {
  it.each([0, 1, 2, 3])(
    "costs two less for each of %i same-named cards in its controller's trash",
    (count) => {
      const g = setup(count),
        id = g.id("p1", lurker, "hand"),
        cost = Math.max(0, 5 - count * 2),
        action = { type: "play" as const, card: id };
      if (cost > 0) {
        if (cost > 1) g.playerOne.energy(cost - 1);
        const before = g.state;
        g.playerOne.expectFailure(action);
        expect(g.state).toEqual(before);
        g.playerOne.energy(1);
      }
      expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      expect(g.card(id).zone).toBe("board");
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.playerOne.state.trash).toHaveLength(count + 1);
    },
  );
  it("ignores enemy trash and same-named cards in hand or on the board", () => {
    const g = setup(0, 3),
      id = g.id("p1", lurker, "hand");
    g.playerOne.energy(3);
    g.playerOne.expectFailure({ type: "play", card: id });
    g.playerOne.energy(2);
    g.playerOne.play(id);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("never generates Energy when the discount exceeds the printed cost", () => {
    const g = setup(4),
      id = g.id("p1", lurker, "hand");
    g.playerOne.energy(2);
    g.playerOne.play(id);
    expect(g.playerOne.state.energy).toBe(2);
  });
});
