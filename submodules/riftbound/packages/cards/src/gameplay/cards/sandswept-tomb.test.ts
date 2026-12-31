import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const tomb = "ven-164-166",
  unit = "ogn-219-298",
  barrier = "ven-126-166",
  singularity = "ogn-105-298",
  mind = "ogn-089-298",
  order = "ogn-214-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [barrier, singularity],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
          ...Array.from({ length: 8 }, () => ({ cardId: mind })),
          { cardId: order },
        ],
      },
      p2: {
        hand: [barrier],
        board: [{ cardId: unit }, ...Array.from({ length: 4 }, () => ({ cardId: order }))],
      },
    },
    [tomb, "ogn-278-298"],
  );
}
describe("Sandswept Tomb", () => {
  it("removes the Power cost from a spell choosing a friendly unit here", () => {
    const g = setup(),
      target = g.ids("p1", unit, "board")[0];
    g.playerOne.energy(2);
    const action = {
      type: "play" as const,
      card: g.id("p1", barrier, "hand"),
      targets: [[target]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.ids("p1", order, "board")).toHaveLength(1);
  });
  it("discounts just one Power even when two friendly units here are chosen", () => {
    const g = setup(),
      targets = g.ids("p1", unit, "board").slice(0, 2);
    g.playerOne.energy(6);
    const a = { type: "play" as const, card: g.id("p1", singularity, "hand"), targets: [targets] },
      before = g.state;
    g.playerOne.expectFailure(a);
    expect(g.state).toEqual(before);
    g.playerOne.power(mind);
    g.act("p1", a);
    expect(g.playerOne.state.power.mind ?? 0).toBe(0);
  });
  it("does not discount a friendly unit at base or a unit friendly only to the opponent", () => {
    const g = setup();
    g.playerOne.energy(2);
    for (const id of [
      g.ids("p1", unit, "board").find((id) => g.card(id).location === "p1:base")!,
      g.id("p2", unit, "board"),
    ])
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", barrier, "hand"),
        targets: [[id]],
      });
  });
  it("does not discount an enemy target at Tomb", () => {
    const g = setup();
    g.playerOne.endTurn();
    g.playerTwo.energy(2);
    g.playerTwo.expectFailure({
      type: "play",
      card: g.id("p2", barrier, "hand"),
      targets: [[g.ids("p1", unit, "board")[0]]],
    });
  });
  it("helps the opposing player during a contested showdown, regardless of battlefield control", () => {
    const g = setup();
    g.playerOne.endTurn();
    const target = g.id("p2", unit, "board");
    g.playerTwo.move([target], "battlefield:0");
    g.playerTwo.energy(2);
    g.playerTwo.play(g.id("p2", barrier, "hand"), { targets: [[target]] });
    expect(g.playerTwo.state.energy).toBe(0);
    expect(g.ids("p2", order, "board")).toHaveLength(4);
  });
});
