import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might, keyword, applyAction } from "./index.ts";
const baccai = "ven-005-166",
  raider = "ven-006-166",
  rune = "ogn-007-298";
function setup(count: number, runeDeck: string[] = []) {
  return new RiftboundTestEngine(
    {
      p1: {
        runeDeck,
        board: [
          { cardId: baccai },
          { cardId: raider, location: "battlefield:0" },
          ...Array.from({ length: count }, () => ({ cardId: rune, ready: false })),
        ],
      },
      p2: { board: [{ cardId: rune, ready: false }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  for (let i = 0; i < 100; i++) {
    const s = g.state;
    if (s.prompt?.type === "orderTriggers") g.asPlayer(s.prompt.player).orderTriggers(s.prompt.ids);
    else if (s.prompt || !s.chain.length) return;
    else {
      expect(applyAction(JSON.parse(JSON.stringify(s)), s.priority, { type: "pass" }).ok).toBe(
        true,
      );
      g.pass();
    }
  }
  throw new Error("Unsettled");
}
function begin(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  settle(g);
  expect(g.might(g.id("p1", baccai, "board"))).toBe(2);
  g.playerTwo.endTurn();
  settle(g);
}
describe("Vendetta beginning rune comparisons", () => {
  it.each([0, 1, 2])(
    "compares controlled runes strictly, including exhausted runes (%i)",
    (count) => {
      const g = setup(count);
      begin(g);
      const b = g.card(g.id("p1", baccai, "board")),
        r = g.card(g.id("p1", raider, "board"));
      expect(might(g.state, b)).toBe(count === 0 ? 3 : 2);
      expect(might(g.state, r)).toBe(count === 0 ? 6 : 4);
      expect(keyword(g.state, r, "ganking")).toBe(count === 0 ? 1 : 0);
    },
  );
  it("checks before Channel and keeps the bonus after catching up", () => {
    const g = setup(0, [rune, rune]);
    begin(g);
    expect(g.playerOne.state.runeDeck).toHaveLength(0);
    expect(g.might(g.id("p1", raider, "board"))).toBe(6);
  });
  it("permits battlefield-to-battlefield movement and expires both bonuses at end of turn", () => {
    const g = setup(0);
    begin(g);
    const id = g.id("p1", raider, "board");
    g.playerOne.move([id], "battlefield:1");
    while (g.state.showdown) g.pass();
    settle(g);
    expect(g.card(id).location).toBe("battlefield:1");
    g.playerOne.endTurn();
    settle(g);
    expect(g.might(id)).toBe(4);
    expect(keyword(g.state, g.card(id), "ganking")).toBe(0);
    expect(g.might(g.id("p1", baccai, "board"))).toBe(2);
  });
});
