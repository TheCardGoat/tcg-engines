import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const mother = "ven-094-166",
  strike = "ven-008-166",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298",
  kill = "ogn-229-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [mother, strike, unit, kill],
        board: [{ cardId: unit }, ...Array.from({ length: 12 }, () => ({ cardId: rune }))],
      },
      p2: { board: [{ cardId: big, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function discard(g: RiftboundTestEngine, card = mother) {
  g.playerOne.energy(3);
  g.playerOne.play(g.id("p1", strike, "hand"), {
    targets: [[g.id("p2", big, "board")]],
    costs: [[g.id("p1", card, "hand")]],
  });
  g.settle();
}
describe("Mask Mother", () => {
  it("offers a paid trigger from discard and gives a friendly unit temporary Might", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    discard(g);
    expect(g.card(g.id("p1", mother, "trash")).zone).toBe("trash");
    expect(g.state.prompt?.type).toBe("targets");
    const action = { type: "chooseTargets" as const, targets: [[id]], payCost: true };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(1);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.might(id)).toBe(4);
    g.settle();
    expect(g.might(id)).toBe(6);
    g.playerOne.endTurn();
    g.settle();
    expect(g.might(id)).toBe(4);
  });
  it("can decline without paying or choosing a target", () => {
    const g = setup();
    discard(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.might(g.id("p1", unit, "board"))).toBe(4);
  });
  it("rejects an enemy target without spending the Energy", () => {
    const g = setup();
    discard(g);
    g.playerOne.energy(1);
    const before = g.state;
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[g.id("p2", big, "board")]],
      payCost: true,
    });
    expect(g.state).toEqual(before);
  });
  it("does not trigger from another card being discarded", () => {
    const g = setup();
    discard(g, unit);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(g.card(g.id("p1", mother, "hand")).zone).toBe("hand");
  });
  it("does not trigger from being played or killed", () => {
    const g = setup(),
      id = g.id("p1", mother, "hand");
    g.playerOne.energy(3);
    g.playerOne.play(id);
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    g.playerOne.energy(4);
    g.playerOne.power(rune, 2);
    g.playerOne.play(g.id("p1", kill, "hand"), { targets: [[id]] });
    g.settle();
    expect(g.card(id).zone).toBe("trash");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
});
