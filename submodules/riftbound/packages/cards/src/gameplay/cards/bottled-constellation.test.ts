import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const bottle = "ven-067-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  token = "token:mech",
  rune = "ogn-126-298";
function setup(cards: string[]) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [unit],
        board: [{ cardId: bottle }, ...cards.map((cardId) => ({ cardId })), { cardId: rune }],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function begin(g: RiftboundTestEngine) {
  g.playerOne.endTurn();
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt).toBeUndefined();
  expect(g.playerOne.state.points).toBe(0);
  g.playerTwo.endTurn();
  g.settle({ triggerOrder: "listed" });
  expect(g.state.phase).toBe("main");
}
function payments(g: RiftboundTestEngine) {
  return Object.values(g.state.cards)
    .filter(
      (c) => c.controller === "p1" && c.zone === "board" && [unit, gear, token].includes(c.cardId),
    )
    .map((c) => c.id);
}
describe("Bottled Constellation", () => {
  it.each([
    [unit, unit, unit],
    [gear, gear, gear],
    [unit, gear, token],
  ])("kills three other objects before the point ability resolves (%j)", (...cards) => {
    const g = setup(cards);
    begin(g);
    const costs = payments(g);
    const action = { type: "chooseTargets" as const, targets: [], payCost: true, costs: [costs] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    for (const id of costs)
      expect(g.card(id).zone).toBe(g.card(id).cardId === token ? "removed" : "trash");
    expect(g.playerOne.state.points).toBe(0);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.points).toBe(1);
    expect(g.card(g.id("p1", bottle, "board")).zone).toBe("board");
  });
  it("can decline without sacrificing anything", () => {
    const g = setup([unit, gear, token]);
    begin(g);
    const ids = payments(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.points).toBe(0);
    for (const id of ids) expect(g.card(id).zone).toBe("board");
  });
  it("rejects too few, duplicate, self, enemy, hand, and rune payments atomically", () => {
    const g = setup([unit, gear, token]);
    begin(g);
    const ids = payments(g),
      before = g.state;
    for (const costs of [
      ids.slice(0, 2),
      [ids[0], ids[0], ids[1]],
      ...[
        g.id("p1", bottle, "board"),
        g.id("p2", unit, "board"),
        g.id("p1", unit, "hand"),
        g.id("p1", rune, "board"),
      ].map((id) => [ids[0], ids[1], id]),
    ]) {
      g.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [],
        payCost: true,
        costs: [costs],
      });
      expect(g.state).toEqual(before);
    }
  });
});
