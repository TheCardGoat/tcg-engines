import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
const relic = "ven-108-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-089-298";
function setup(deck: string[], onBoard = false, trash: string[] = []) {
  return new RiftboundTestEngine({
    p1: {
      deck,
      trash,
      hand: onBoard ? [] : [relic],
      board: [
        { cardId: unit },
        ...(onBoard ? [{ cardId: relic }] : []),
        ...Array.from({ length: 5 }, () => ({ cardId: rune })),
      ],
    },
    p2: { board: [{ cardId: unit }] },
  });
}

function play(g: RiftboundTestEngine) {
  g.playerOne.energy(5);
  g.playerOne.play(g.id("p1", relic, "hand"));
  g.settle();
}
function choose(g: RiftboundTestEngine, bonus: number) {
  const id = g.id("p1", unit, "board"),
    action = { type: "chooseTargets" as const, targets: [[id]] };
  expect(g.state.prompt?.type).toBe("targets");
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  const saved = JSON.parse(JSON.stringify(g.state));
  const first = applyAction(saved, saved.priority, { type: "pass" });
  expect(first.ok).toBe(true);
  if (!first.ok) throw new Error("Serialized pass failed");
  const second = applyAction(first.state, first.state.priority, { type: "pass" });
  expect(second.ok).toBe(true);
  if (!second.ok) throw new Error("Serialized resolution failed");
  expect(might(second.state, second.state.cards[id])).toBe(4 + bonus);
  g.settle();
  expect(g.might(id)).toBe(4 + bonus);
}
describe("Forgotten Relic", () => {
  it.each([
    [unit, 4],
    ["ven-058-166", 2],
  ] as const)("burns %s and gives its Might to a friendly unit", (burned, bonus) => {
    const g = setup([burned, gear]);
    const top = g.playerOne.state.deck[0];
    play(g);
    expect(g.card(top).zone).toBe("trash");
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
    choose(g, bonus);
    g.playerOne.endTurn();
    g.settle();
    expect(g.might(g.id("p1", unit, "board"))).toBe(4);
  });
  it.each([gear, "ogn-095-298"])("burns %s without creating a unit follow-up", (burned) => {
    const g = setup([burned, unit]);
    play(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(g.ids("p1", burned, "trash")).toHaveLength(1);
    expect(g.might(g.id("p1", unit, "board"))).toBe(4);
  });
  it("burns at its controller's Beginning Phase, not the opponent's", () => {
    const g = setup([unit, unit, unit, unit], true);
    g.playerOne.endTurn();
    g.settle();
    expect(g.playerOne.state.deck).toHaveLength(4);
    g.playerTwo.endTurn();
    g.settle();
    expect(g.ids("p1", unit, "trash")).toHaveLength(1);
    choose(g, 4);
  });
  it("remembers the actual card burned after Burnout replenishes the deck", () => {
    const g = setup([], false, [unit]);
    play(g);
    expect(g.playerTwo.state.points).toBe(1);
    expect(g.ids("p1", unit, "trash")).toHaveLength(1);
    choose(g, 4);
  });
});
