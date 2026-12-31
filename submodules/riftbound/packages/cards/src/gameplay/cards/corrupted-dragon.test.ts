import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const dragon = "ven-091-166",
  unit = "ogn-219-298",
  five = "ven-119-166",
  big = "ogn-088-298",
  rune = "ogn-126-298";

function combat() {
  const g = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: dragon }, { cardId: unit }] },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: five, location: "battlefield:0" },
          { cardId: big, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  g.playerOne.move([g.id("p1", dragon, "board")], "battlefield:0");
  g.settle();
  expect(g.state.prompt?.type).toBe("targets");
  return g;
}
describe("Corrupted Dragon", () => {
  it.each([0, 4, 5, 7])(
    "enters ready only when its score %i is more than three short of victory",
    (points) => {
      const g = new RiftboundTestEngine({
        p1: { points, hand: [dragon], board: Array.from({ length: 12 }, () => ({ cardId: rune })) },
        p2: { points: 7 },
      });
      g.playerOne.energy(10);
      g.playerOne.power(rune, 2);
      const id = g.id("p1", dragon, "hand");
      g.playerOne.play(id);
      expect(g.card(id).ready).toBe(points < 5);
    },
  );
  it("moves any chosen eligible enemies here to their controller's base", () => {
    const g = combat(),
      ids = Object.values(g.state.cards)
        .filter((c) => c.location === "battlefield:0" && [unit, five].includes(c.cardId))
        .map((c) => c.id);
    const action = { type: "chooseTargets" as const, targets: [ids], payCost: true };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    for (const id of ids) expect(g.card(id).location).toBe("p2:base");
    expect(g.card(g.id("p2", big, "board")).location).toBe("battlefield:0");
  });
  it("rejects larger, remote, and friendly units", () => {
    const g = combat();
    const remote = Object.values(g.state.cards).find(
      (c) => c.cardId === unit && c.location === "battlefield:1",
    )!.id;
    for (const id of [remote, g.id("p2", big, "board"), g.id("p1", unit, "board")]) {
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]], payCost: true });
      expect(g.state).toEqual(before);
    }
  });
  it("may decline without moving enemies", () => {
    const g = combat();
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.card(g.id("p2", five, "board")).location).toBe("battlefield:0");
  });
});
