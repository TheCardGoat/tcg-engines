import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const otter = "ven-053-166",
  unit = "ogn-219-298";
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 80; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt || (!s.chain.length && !s.showdown)) return;
    else {
      expect(applyAction(JSON.parse(JSON.stringify(s)), s.priority, { type: "pass" }).ok).toBe(
        true,
      );
      g.pass();
    }
  }
  throw new Error("Unsettled");
}
function setup(count = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        board: [{ cardId: unit }, ...Array.from({ length: count }, () => ({ cardId: otter }))],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function cycle(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.endTurn();
  settle(g);
}
describe("Otterpus", () => {
  it.each([1, 2, 3])("replaces conquer on own turn %s only when within the first two", (turn) => {
    const g = setup();
    for (let i = 1; i < turn; i++) cycle(g);
    const hand = g.playerOne.state.hand.length;
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    settle(g);
    expect(g.playerOne.state.turns).toBe(turn);
    expect(g.playerOne.state.points).toBe(turn <= 2 ? 0 : 1);
    expect(g.playerOne.state.hand.length - hand).toBe(turn <= 2 ? 1 : 0);
    expect(g.playerOne.state.scored).toContain("battlefield:0");
    expect(g.state.battlefields[0].controller).toBe("p1");
  });
  it("replaces the opponent's score regardless of Otterpus's location or controller", () => {
    const g = setup();
    g.playerOne.endTurn();
    settle(g);
    const hand = g.playerTwo.state.hand.length;
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:1");
    settle(g);
    expect(g.playerTwo.state.points).toBe(0);
    expect(g.playerTwo.state.hand).toHaveLength(hand + 1);
  });
  it("multiple copies replace a score with just one draw", () => {
    const g = setup(2),
      hand = g.playerOne.state.hand.length;
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    settle(g);
    expect(g.playerOne.state.points).toBe(0);
    expect(g.playerOne.state.hand).toHaveLength(hand + 1);
  });
  it("replaces a second-turn hold, but preserves a separate hold-trigger point", () => {
    const g = new RiftboundTestEngine(
      { p1: { board: [{ cardId: otter }, { cardId: "ogn-066-298", location: "battlefield:0" }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    cycle(g);
    expect(g.playerOne.state.points).toBe(1);
    expect(g.playerOne.state.holdPointsThisTurn ?? 0).toBe(0);
    expect(g.playerOne.state.cardsDrawnThisTurn).toBe(2);
    cycle(g);
    expect(g.playerOne.state.points).toBe(3);
    expect(g.playerOne.state.holdPointsThisTurn).toBe(1);
  });
  it("does not replace Burnout points", () => {
    const g = new RiftboundTestEngine(
      { p1: { deck: [], trash: [unit], board: [{ cardId: otter }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    cycle(g);
    expect(g.playerTwo.state.points).toBe(1);
  });
});
