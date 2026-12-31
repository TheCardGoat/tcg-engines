import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
const blind = "rad-044-167",
  unit = "ogn-219-298",
  calm = "ogn-042-298",
  fury = "ogn-007-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [blind, "rad-013-167"],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
          ...Array.from({ length: 8 }, () => ({ cardId: calm })),
          ...Array.from({ length: 5 }, () => ({ cardId: fury })),
        ],
      },
      p2: {
        board: [
          { cardId: unit, ready: false },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function cast(g: RiftboundTestEngine) {
  g.playerOne.energy(4);
  g.playerOne.power(calm, 2);
  const id = g.id("p1", blind, "hand");
  g.playerOne.expectFailure({ type: "play", card: id, location: "p1:base" });
  g.playerOne.play(id, { location: "battlefield:0" });
  g.settle();
  return id;
}
describe("Hunting Blind", () => {
  it("gives a friendly unit here +2 Might while it defends", () => {
    const attacker = "ogn-088-298";
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: attacker }] },
        p2: {
          board: [
            { cardId: blind, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const defender = g.id("p2", unit, "board");
    const before = might(g.state, g.state.cards[defender]);
    g.playerOne.move([g.id("p1", attacker, "board")], "battlefield:0");
    for (let i = 0; i < 20 && !g.state.prompt; i++) g.pass();
    expect(g.state.prompt?.type).toBe("damage");
    expect(might(g.state, g.state.cards[defender])).toBe(before + 2);
  });
  it("dies when an opponent holds its battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: blind, location: "battlefield:0" }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = g.id("p1", blind, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[source].zone).toBe("trash");
  });
  it("moves an exhausted enemy from base to its entry battlefield", () => {
    const g = setup(),
      target = g.id("p2", unit, "board");
    cast(g);
    const action = { type: "chooseTargets" as const, targets: [[target]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target)).toMatchObject({ location: "battlefield:0", ready: false });
    expect(g.state.showdown?.location).toBe("battlefield:0");
    expect(keyword(g.state, g.card(g.id("p1", unit, "board")), "shield")).toBe(2);
    expect(keyword(g.state, g.card(target), "shield")).toBe(0);
    expect(keyword(g.state, g.card(g.ids("p1", unit, "board")[1]), "shield")).toBe(0);
  });
  it("allows declining and rejects friendly movement targets", () => {
    const g = setup(),
      target = g.id("p2", unit, "board");
    cast(g);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p1", unit, "board")]] });
    g.playerOne.chooseTargets([[]]);
    g.settle();
    expect(g.card(target).location).toBe("p2:base");
    expect(g.state.showdown).toBeUndefined();
  });
  it("moves from a different battlefield", () => {
    const g = setup(),
      target = g.ids("p2", unit, "board")[1];
    cast(g);
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.card(target).location).toBe("battlefield:0");
  });
  it("removes its Shield aura when the gear is destroyed", () => {
    const g = setup(),
      target = g.id("p2", unit, "board"),
      id = cast(g);
    g.playerOne.chooseTargets([[]]);
    g.settle();
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.energy(3);
    g.playerOne.power(fury);
    g.playerOne.play(g.id("p1", "rad-013-167", "hand"), { modes: [1], targets: [[id]] });
    g.settle();
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(target).location).toBe("p2:base");
    expect(keyword(g.state, g.card(g.id("p1", unit, "board")), "shield")).toBe(0);
  });
});
