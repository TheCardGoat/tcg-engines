import { expect } from "vitest";
import { RiftboundTestEngine, might, applyAction } from "../../../../engine/src/index.ts";
export const baccai = "ven-005-166",
  raider = "ven-006-166",
  rune = "ogn-007-298";
export function setup(count: number, runeDeck: string[] = []) {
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
export function settle(g: RiftboundTestEngine) {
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
export function begin(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  settle(g);
  expect(might(g.state, g.state.cards[g.id("p1", baccai, "board")])).toBe(2);
  g.playerTwo.endTurn();
  settle(g);
}
