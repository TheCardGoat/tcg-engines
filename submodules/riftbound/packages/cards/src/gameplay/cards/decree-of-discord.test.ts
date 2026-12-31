import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const decree = "ven-107-166",
  two = "ogn-210-298",
  one = "ogn-216-298",
  wrong = "ogn-044-298",
  rune = "ogn-166-298",
  buff = "ogn-058-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: { hand: [decree], board: [{ cardId: two }, { cardId: rune }, { cardId: rune }] },
      p2: {
        hand: [buff],
        board: [
          { cardId: two },
          { cardId: two, location: "battlefield:0" },
          { cardId: one, location: "battlefield:0" },
          { cardId: wrong },
          { cardId: rune },
          { cardId: rune },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(1);
  g.playerOne.power(rune);
}
describe("Decree of Discord", () => {
  it.each([false, true])(
    "returns a five-Might group across locations or chooses none (%s)",
    (zero) => {
      const g = setup();
      fund(g);
      const ids = zero ? [] : [...g.ids("p2", two, "board"), g.id("p2", one, "board")],
        action = { type: "play" as const, card: g.id("p1", decree, "hand"), targets: [ids] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      for (const id of ids) expect(g.playerTwo.state.hand).toContain(id);
    },
  );
  it("rejects friendly units and non-Order enemies without spending resources", () => {
    const g = setup();
    fund(g);
    for (const id of [g.id("p1", two, "board"), g.id("p2", wrong, "board")]) {
      const before = g.state;
      g.playerOne.expectFailure({
        type: "play",
        card: g.id("p1", decree, "hand"),
        targets: [[id]],
      });
      expect(g.state).toEqual(before);
    }
  });
  it("requires a maximal legal subset when a response raises the total above five", () => {
    const g = setup();
    fund(g);
    const ids = g.ids("p2", two, "board");
    g.playerOne.play(g.id("p1", decree, "hand"), { targets: [ids] });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(2);
    g.playerTwo.play(g.id("p2", buff, "hand"), { targets: [[ids[0]]] });
    g.settle();
    expect(g.state.prompt?.type).toBe("targetSubset");
    g.playerOne.expectFailure({ type: "chooseTargetSubset", targets: [[]] });
    g.playerOne.chooseTargetSubset([[ids[0]]]);
    g.settle();
    expect(g.card(ids[0]).zone).toBe("hand");
    expect(g.card(ids[1]).zone).toBe("board");
  });
});
