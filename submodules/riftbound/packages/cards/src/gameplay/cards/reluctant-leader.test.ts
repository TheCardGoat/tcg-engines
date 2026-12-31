import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const leader = "ven-121-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  porobot = "ven-058-166",
  design = "ven-051-166",
  rune = "ogn-214-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [leader, unit, porobot, gear, design],
        board: [{ cardId: leader }, ...Array.from({ length: 16 }, () => ({ cardId: rune }))],
      },
      p2: { hand: [unit], board: Array.from({ length: 5 }, () => ({ cardId: rune })) },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function play(g: RiftboundTestEngine, card: string) {
  const cost = getGameplayCard(card).cost;
  g.playerOne.energy(cost.energy);
  if (cost.power) g.playerOne.power(rune, cost.power);
  const id = g.id("p1", card, "hand"),
    action = { type: "play" as const, card: id };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
  return id;
}
describe("Reluctant Leader", () => {
  it("stacks bonuses for ordinary and dual-type units, then expires them", () => {
    const g = setup(),
      id = g.id("p1", leader, "board");
    play(g, unit);
    expect(g.might(id)).toBe(5);
    play(g, porobot);
    expect(g.might(id)).toBe(7);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(3);
  });
  it("does not trigger for itself, but an existing Leader observes the new copy", () => {
    const g = setup(),
      first = g.id("p1", leader, "board"),
      second = play(g, leader);
    expect(g.might(first)).toBe(5);
    expect(g.might(second)).toBe(3);
  });
  it("does not trigger for friendly gear or opposing unit plays", () => {
    const g = setup(),
      id = g.id("p1", leader, "board");
    play(g, gear);
    expect(g.might(id)).toBe(3);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.energy(getGameplayCard(unit).cost.energy);
    g.playerTwo.play(g.id("p2", unit, "hand"));
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(3);
    expect(g.state.prompt).toBeUndefined();
  });
  it("triggers for a unit token played by a spell", () => {
    const g = setup(),
      id = g.id("p1", leader, "board");
    play(g, design);
    g.playerOne.chooseLocation("p1:base");
    g.settle({ triggerOrder: "listed" });
    expect(
      Object.values(g.state.cards).filter((c) => c.cardId === "token:mech" && c.zone === "board"),
    ).toHaveLength(1);
    expect(g.might(id)).toBe(5);
  });
});
