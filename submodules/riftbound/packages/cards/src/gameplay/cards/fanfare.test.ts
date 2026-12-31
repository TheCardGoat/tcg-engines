import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const fanfare = "rad-047-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-089-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [fanfare, fanfare, unit, unit, unit, unit, gear],
        board: [
          { cardId: "rad-022-167" },
          { cardId: gear },
          ...Array.from({ length: 32 }, () => ({ cardId: rune })),
        ],
      },
      p2: { hand: [unit], board: Array.from({ length: 5 }, () => ({ cardId: rune })) },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function play(g: RiftboundTestEngine, cardId: string) {
  const c = getGameplayCard(cardId).cost;
  g.playerOne.energy(c.energy);
  if (c.power) g.playerOne.power(rune, c.power);
  g.playerOne.play(g.id("p1", cardId, "hand"));
  g.settle({ triggerOrder: "listed" });
}
describe("Fanfare", () => {
  it("draws on exactly the next three unit plays", () => {
    const g = setup();
    play(g, fanfare);
    const count = g.playerOne.state.hand.length;
    for (let i = 0; i < 4; i++) {
      play(g, unit);
      expect(g.playerOne.state.hand).toHaveLength(count - (i === 3 ? 1 : 0));
    }
    expect(g.state.delayedTriggers ?? []).toHaveLength(0);
  });
  it("ignores gear and counts unit tokens, including JSON continuation", () => {
    const g = setup();
    play(g, fanfare);
    play(g, gear);
    expect(g.state.delayedTriggers?.[0].remaining).toBe(3);
    const count = g.playerOne.state.hand.length;
    g.playerOne.activate(g.id("p1", "rad-022-167", "board"), 1, {
      costs: [[g.id("p1", gear, "board")]],
    });
    g.settle({ triggerOrder: "listed" });
    const action = { type: "chooseLocation" as const, location: "p1:base" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(count + 1);
    expect(g.state.delayedTriggers?.[0].remaining).toBe(2);
  });
  it("tracks two resolved copies independently", () => {
    const g = setup();
    play(g, fanfare);
    play(g, fanfare);
    const count = g.playerOne.state.hand.length;
    play(g, unit);
    expect(g.playerOne.state.hand).toHaveLength(count + 1);
    expect(g.state.delayedTriggers?.map((t) => t.remaining)).toEqual([2, 2]);
  });
  it("expires unused occurrences and does not draw for the opponent", () => {
    const g = setup();
    play(g, fanfare);
    g.playerOne.endTurn();
    expect(g.state.delayedTriggers ?? []).toHaveLength(0);
    const count = g.playerOne.state.hand.length;
    g.playerTwo.energy(4);
    g.playerTwo.play(g.id("p2", unit, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.hand).toHaveLength(count);
    g.playerTwo.endTurn();
    const ownCount = g.playerOne.state.hand.length;
    play(g, unit);
    expect(g.playerOne.state.hand).toHaveLength(ownCount - 1);
  });
});
