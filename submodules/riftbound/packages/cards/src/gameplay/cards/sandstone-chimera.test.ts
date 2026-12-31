import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const chimera = "ven-036-166",
  rune = "ogn-126-298",
  catalyst = "ogn-138-298",
  retreat = "ogn-104-298";
function setup(location: "p1:base" | "battlefield:0" = "battlefield:0", copies = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [catalyst, retreat],
        runeDeck: Array(6).fill(rune),
        board: [
          ...Array.from({ length: copies }, () => ({ cardId: chimera, location })),
          ...Array.from({ length: 5 }, () => ({ cardId: rune })),
        ],
      },
      p2: { runeDeck: Array(6).fill(rune) },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Sandstone Chimera", () => {
  it.each([1, 2])("limits both players to one rune at Channel with %i copies", (copies) => {
    const g = setup("battlefield:0", copies);
    g.playerOne.endTurn();
    expect(g.playerTwo.state.runeDeck).toHaveLength(5);
    const action = { type: "endTurn" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    expect(g.playerOne.state.runeDeck).toHaveLength(5);
  });
  it("does not change Channel while at base", () => {
    const g = setup("p1:base");
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    expect(g.playerOne.state.runeDeck).toHaveLength(4);
    expect(g.playerTwo.state.runeDeck).toHaveLength(4);
  });
  it("does not limit a spell that channels two runes", () => {
    const g = setup();
    const arriving = g.playerOne.state.runeDeck.slice(0, 2);
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", catalyst, "hand"));
    g.settle();
    expect(g.playerOne.state.runeDeck).toHaveLength(4);
    for (const id of arriving) expect(g.card(id)).toMatchObject({ zone: "board", ready: false });
  });
  it("stops applying immediately when Chimera leaves the battlefield", () => {
    const g = setup();
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[g.id("p1", chimera, "board")]] });
    g.settle();
    g.playerOne.endTurn();
    expect(g.playerTwo.state.runeDeck).toHaveLength(4);
  });
});
