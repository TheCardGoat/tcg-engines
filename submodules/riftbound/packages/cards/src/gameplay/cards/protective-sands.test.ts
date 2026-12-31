import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const field = "ven-162-166",
  unit = "ogn-219-298",
  rune = "ogn-126-298";
function setup(count: number) {
  return new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: unit }, ...Array.from({ length: count }, () => ({ cardId: rune }))] },
      p2: { board: Array.from({ length: 6 }, () => ({ cardId: rune })) },
    },
    [field, "ogn-278-298"],
  );
}

function conquer(
  g: RiftboundTestEngine,
  destination: "battlefield:0" | "battlefield:1" = "battlefield:0",
) {
  g.playerOne.move([g.id("p1", unit, "board")], destination);
  g.settle({ showdown: true });
}
describe("Protective Sands", () => {
  it.each([1, 4])("allows paying one Energy to draw with %i controlled runes", (count) => {
    const g = setup(count),
      deck = g.playerOne.state.deck.length;
    conquer(g);
    expect(g.playerOne.state.points).toBe(1);
    expect(g.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    g.playerOne.energy(1);
    const action = { type: "chooseTargets" as const, targets: [], payCost: true };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.deck.length).toBe(deck);
    expect(g.state.chain.length).toBeGreaterThan(0);
    g.settle({ showdown: true });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.deck.length).toBe(deck - 1);
  });
  it("can decline with no runes or Energy", () => {
    const g = setup(0),
      deck = g.playerOne.state.deck.length;
    conquer(g);
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ showdown: true });
    expect(g.playerOne.state.deck.length).toBe(deck);
    expect(g.playerOne.state.points).toBe(1);
  });
  it("does not trigger with five runes, including exhausted ones", () => {
    const g = setup(5),
      deck = g.playerOne.state.deck.length;
    g.playerOne.energy(5);
    conquer(g);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
    expect(g.playerOne.state.deck.length).toBe(deck);
  });
  it("does not trigger for conquering another battlefield", () => {
    const g = setup(1);
    conquer(g, "battlefield:1");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
  it("does not trigger again for holding", () => {
    const g = setup(1);
    conquer(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ showdown: true });
    const deck = g.playerOne.state.deck.length;
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle({ showdown: true });
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.deck.length).toBe(deck - 1);
  });
  it("offers the payment to the conquering player rather than the battlefield owner", () => {
    const g = new RiftboundTestEngine({ p2: { board: [{ cardId: unit }, { cardId: rune }] } }, [
      field,
      "ogn-278-298",
    ]);
    g.playerOne.endTurn();
    const deck = g.playerTwo.state.deck.length;
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    g.settle({ showdown: true });
    expect(g.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: false });
    g.playerTwo.energy(1);
    g.playerTwo.chooseTargets([], { payCost: true });
    g.settle({ showdown: true });
    expect(g.playerTwo.state.deck.length).toBe(deck - 1);
  });
});
