import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const shroud = "ven-031-166",
  unit = "ogn-219-298",
  rune = "ogn-089-298",
  stupefy = "ogn-095-298",
  discipline = "ogn-058-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [shroud, discipline, "ven-052-166"],
        board: [{ cardId: unit }, ...Array.from({ length: 10 }, () => ({ cardId: rune }))],
      },
      p2: {
        hand: [stupefy],
        board: [{ cardId: unit }, ...Array.from({ length: 3 }, () => ({ cardId: rune }))],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function cast(g: RiftboundTestEngine, from: "hand" | "trash" = "hand") {
  const target = g.id("p1", unit, "board"),
    card = g.id("p1", shroud, from);
  g.playerOne.energy(from === "hand" ? 1 : 2);
  const action = { type: "play" as const, card, targets: [[target]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
  return { target, card };
}
describe("Twilight Shroud", () => {
  it("grants +1 and prevents enemy choices while allowing friendly choices", () => {
    const g = setup(),
      { target } = cast(g);
    expect(g.might(target)).toBe(5);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", discipline, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(1);
    const action = {
      type: "play" as const,
      card: g.id("p2", stupefy, "hand"),
      targets: [[target]],
    };
    const before = g.state;
    g.playerTwo.expectFailure(action);
    expect(g.state).toEqual(before);
    g.act("p2", { ...action, targets: [[g.id("p2", unit, "board")]] });
    g.settle();
    expect(g.might(target)).toBe(7);
  });
  it("expires protection and Might at turn end", () => {
    const g = setup(),
      { target } = cast(g);
    g.playerOne.endTurn();
    g.settle();
    expect(g.might(target)).toBe(4);
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", stupefy, "hand"), { targets: [[target]] });
    g.settle();
    expect(g.might(target)).toBe(3);
  });
  it("replays for two Energy through Flow, stacks Might, and is banished", () => {
    const g = setup(),
      { target, card } = cast(g);
    expect(g.card(card).zone).toBe("trash");
    g.playerOne.energy(1);
    g.playerOne.expectFailure({ type: "play", card, targets: [[target]] });
    g.playerOne.energy(1);
    g.playerOne.play(card, { targets: [[target]] });
    g.settle();
    expect(g.card(card).zone).toBe("banished");
    expect(g.might(target)).toBe(6);
  });
  it("clears protection when leaving play, so replaying does not retain it", () => {
    const g = setup(),
      { target } = cast(g);
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", "ven-052-166", "hand"), { modes: [0], targets: [[target]] });
    g.settle();
    expect(g.card(target).zone).toBe("hand");
    g.playerOne.energy(4);
    g.playerOne.play(target);
    g.settle();
    expect(g.might(target)).toBe(4);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", discipline, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", stupefy, "hand"), { targets: [[target]] });
    g.settle();
    expect(g.might(target)).toBe(5);
  });
  it("rejects an enemy unit", () => {
    const g = setup();
    g.playerOne.energy(1);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", shroud, "hand"),
      targets: [[g.id("p2", unit, "board")]],
    });
  });
});
