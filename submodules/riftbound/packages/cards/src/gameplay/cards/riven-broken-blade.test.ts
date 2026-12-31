import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const riven = "rad-043-167",
  unit = "ogn-219-298",
  life = "rad-029-167",
  hunker = "rad-034-167",
  rune = "ogn-042-298";
function setup(buff = 0, cardId = riven) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [life, life, hunker],
        board: [
          { cardId, buff },
          { cardId: unit, buff: 1 },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function exhaustRiven(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(1);
  g.playerOne.play(g.id("p1", life, "hand"), { costs: [[id]] });
  g.settle();
}
describe("Riven, Broken Blade", () => {
  it.each([riven, "rad-043a-167"])("buffs %s when exhausted as a cost", (cardId) => {
    const g = setup(0, cardId),
      id = g.id("p1", cardId, "board");
    exhaustRiven(g, id);
    const action = { type: "chooseTargets" as const, modes: [0], targets: [] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(id)).toMatchObject({ buff: 1, ready: false });
  });
  it.each([1, 2])("mode %i spends only her own buff", (mode) => {
    const g = setup(1),
      id = g.id("p1", riven, "board"),
      enemy = g.id("p2", unit, "board");
    exhaustRiven(g, id);
    g.playerOne.chooseTargets(mode === 1 ? [[enemy]] : [], { modes: [mode] });
    g.settle();
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "spendBuff", options: [id] });
    g.playerOne.expectFailure({ type: "chooseCards", cards: [g.id("p1", unit, "board")] });
    g.playerOne.chooseCards([id]);
    g.settle();
    expect(g.card(id).buff).toBe(0);
    expect(g.card(id).ready).toBe(mode === 2);
    expect(!!g.card(enemy).stunned).toBe(mode === 1);
  });
  it("cannot use another unit's buff when Riven has none", () => {
    const g = setup(),
      id = g.id("p1", riven, "board");
    exhaustRiven(g, id);
    g.playerOne.chooseTargets([], { modes: [2] });
    g.settle();
    expect(g.card(id).ready).toBe(false);
    expect(g.card(g.id("p1", unit, "board")).buff).toBe(1);
  });
  it("prevents repeating a mode on the same turn and resets next turn", () => {
    const g = setup(),
      id = g.id("p1", riven, "board");
    exhaustRiven(g, id);
    g.playerOne.chooseTargets([], { modes: [0] });
    g.settle();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", hunker, "hand"), { targets: [[id]] });
    g.settle();
    exhaustRiven(g, id);
    g.playerOne.expectFailure({ type: "chooseTargets", modes: [0], targets: [] });
    g.playerOne.chooseTargets([], { modes: [2] });
    g.settle();
    g.playerOne.chooseCards([id]);
    g.settle();
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.playerOne.move([id], "battlefield:0");
    g.settle();
    g.playerOne.chooseTargets([], { modes: [0] });
    g.settle();
    expect(g.card(id).buff).toBe(1);
  });
});
