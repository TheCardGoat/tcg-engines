import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const brawl = "rad-004-167",
  unit = "ogn-219-298",
  rune = "ogn-007-298",
  stupefy = "ogn-095-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [brawl, brawl, stupefy],
        board: [
          { cardId: unit, buff: 1 },
          { cardId: "ogn-090-298" },
          ...Array.from({ length: 15 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        hand: [stupefy],
        board: [
          { cardId: "ogn-088-298", location: "battlefield:0" },
          ...Array.from({ length: 5 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function cast(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(3);
  g.playerOne.power(rune);
  g.playerOne.play(g.id("p1", brawl, "hand"), { targets: [[id]] });
}
describe("Brawl", () => {
  it("snapshots buffed Might as Assault, applies it while attacking, and stacks", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    cast(g, id);
    g.settle();
    expect(keyword(g.state, g.card(id), "assault")).toBe(5);
    expect(g.might(id)).toBe(5);
    cast(g, id);
    g.settle();
    expect(keyword(g.state, g.card(id), "assault")).toBe(10);
    g.playerOne.move([id], "battlefield:0");
    expect(g.might(id)).toBe(15);
  });
  it("uses resolution-time Might after an opposing reaction", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    cast(g, id);
    g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", stupefy, "hand"), { targets: [[id]] });
    g.settle();
    expect(keyword(g.state, g.card(id), "assault")).toBe(4);
  });
  it("keeps the grant fixed after a Might change and removes it at turn end", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    cast(g, id);
    g.settle();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", stupefy, "hand"), { targets: [[id]] });
    g.settle();
    expect(g.might(id)).toBe(4);
    expect(keyword(g.state, g.card(id), "assault")).toBe(5);
    g.playerOne.endTurn();
    g.settle();
    expect(keyword(g.state, g.card(id), "assault")).toBe(0);
  });
  it("accepts enemy units, rejects gear, and preserves a serialized chain", () => {
    const g = setup();
    g.playerOne.energy(3);
    g.playerOne.power(rune);
    const action = {
      type: "play" as const,
      card: g.id("p1", brawl, "hand"),
      targets: [[g.id("p1", "ogn-090-298", "board")]],
    };
    g.playerOne.expectFailure(action);
    const id = g.id("p2", "ogn-088-298", "board");
    g.act("p1", { ...action, targets: [[id]] });
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
    ).toBe(true);
    g.settle();
    expect(keyword(g.state, g.card(id), "assault")).toBe(8);
  });
});
