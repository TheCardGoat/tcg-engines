import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const swimmer = "rad-014-167",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  rune = "ogn-007-298";
function setup(replacement = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [swimmer],
        board: [
          { cardId: unit },
          { cardId: gear },
          ...(replacement ? [{ cardId: "ven-022-166" }] : []),
          ...Array.from({ length: 5 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }, { cardId: gear }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Shimmering Swimmer", () => {
  it("enters without a damage trigger when the optional cost is declined", () => {
    const g = setup();
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", swimmer, "hand"), { costs: [[]] });
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(g.ids("p1", unit, "board")).toHaveLength(1);
  });
  it.each([unit, gear])("kills friendly %s as a cost, then chooses a damage target", (cardId) => {
    const g = setup();
    g.playerOne.energy(3);
    const paid = g.id("p1", cardId, "board"),
      id = g.id("p1", swimmer, "hand");
    const action = { type: "play" as const, card: id, costs: [[paid]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(paid).zone).toBe("trash");
    g.settle();
    expect(g.state.prompt?.type).toBe("targets");
    const target = g.id("p2", unit, "board");
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.card(target).damage).toBe(2);
  });
  it("can damage itself and rejects gear as the trigger target", () => {
    const g = setup();
    g.playerOne.energy(3);
    const id = g.id("p1", swimmer, "hand");
    g.playerOne.play(id, { costs: [[g.id("p1", gear, "board")]] });
    g.settle();
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", gear, "board")]] });
    g.playerOne.chooseTargets([[id]]);
    g.settle();
    expect(g.card(id).damage).toBe(2);
  });
  it("rejects enemy objects, runes, and two sacrifices atomically", () => {
    const g = setup();
    g.playerOne.energy(3);
    const id = g.id("p1", swimmer, "hand");
    for (const costs of [
      [g.id("p2", unit, "board")],
      [g.id("p1", rune, "board")],
      [g.id("p1", unit, "board"), g.id("p1", gear, "board")],
    ])
      g.playerOne.expectFailure({ type: "play", card: id, costs: [costs] });
    expect(g.card(id).zone).toBe("hand");
    expect(g.playerOne.state.energy).toBe(3);
  });
  it("a replaced kill still pays the additional cost and enables damage", () => {
    const g = setup(true);
    g.playerOne.energy(3);
    const paid = g.id("p1", gear, "board");
    g.playerOne.play(g.id("p1", swimmer, "hand"), { costs: [[paid]] });
    g.settle();
    expect(g.card(paid).zone).toBe("banished");
    expect(g.playerOne.state.unitsOrGearDiedThisTurn ?? 0).toBe(0);
    const target = g.id("p2", unit, "board");
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.card(target).damage).toBe(2);
  });
});
