import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
const gear = "rad-022-167",
  unit = "ogn-219-298",
  otherGear = "ogn-090-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        board: [
          { cardId: gear },
          { cardId: unit },
          { cardId: unit, location: "battlefield:0" },
          { cardId: otherGear },
        ],
      },
      p2: { board: [{ cardId: unit }, { cardId: otherGear }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Whirling Twirligig", () => {
  it("exhausts to play exhausted Gold which cannot immediately be used", () => {
    const g = setup(),
      id = g.id("p1", gear, "board");
    g.playerOne.activate(id, 0);
    g.settle();
    const gold = g.id("p1", "unl-t05", "board");
    expect(g.card(gold)).toMatchObject({ ready: false, location: "p1:base" });
    expect(g.card(id).ready).toBe(false);
    g.playerOne.expectFailure({ type: "activate", card: gold, ability: 0, costs: [[gold]] });
    g.playerOne.expectFailure({ type: "activate", card: id, ability: 0 });
  });
  it.each([
    [1, otherGear, "ven-t04", 1],
    [2, unit, "token:mech", 3],
  ] as const)("ability %i sacrifices %s for %s", (ability, payment, token, strength) => {
    const g = setup(),
      id = g.id("p1", gear, "board"),
      paid = g.id("p1", payment, "board");
    const action = { type: "activate" as const, card: id, ability, costs: [[paid]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(paid).zone).toBe("trash");
    g.settle();
    expect(g.state.prompt).toMatchObject({ type: "token", cardId: token });
    g.playerOne.chooseLocation("battlefield:0");
    g.settle();
    const created = g.card(g.id("p1", token, "board"));
    expect(created).toMatchObject({ location: "battlefield:0", ready: false });
    expect(might(g.state, created)).toBe(strength);
  });
  it("can exhaust then sacrifice itself for a Recruit", () => {
    const g = setup(),
      id = g.id("p1", gear, "board");
    g.playerOne.activate(id, 1, { costs: [[id]], costOrder: ["exhaust", 0] });
    g.settle();
    expect(g.card(id).zone).toBe("trash");
    g.playerOne.chooseLocation("p1:base");
    g.settle();
    expect(g.ids("p1", "ven-t04", "board")).toHaveLength(1);
  });
  it("rejects enemy sacrifices and the wrong permanent kind", () => {
    const g = setup(),
      id = g.id("p1", gear, "board");
    for (const [ability, paid] of [
      [1, g.id("p2", otherGear, "board")],
      [1, g.id("p1", unit, "board")],
      [2, g.id("p1", otherGear, "board")],
    ] as const)
      g.playerOne.expectFailure({ type: "activate", card: id, ability, costs: [[paid]] });
    expect(g.card(id).ready).toBe(true);
  });
});
