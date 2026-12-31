import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const prefect = "ven-102-166",
  gear = "ogn-090-298",
  unit = "ogn-219-298",
  porobot = "ven-058-166";

function setup(card = gear) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [gear],
        board: [{ cardId: prefect }, { cardId: unit }, { cardId: "ogn-007-298" }],
      },
      p2: { hand: [card], board: Array.from({ length: 5 }, () => ({ cardId: "ogn-007-298" })) },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function playEnemy(g: RiftboundTestEngine, card = gear) {
  g.playerOne.endTurn();
  g.settle();
  const id = g.id("p2", card, "hand");
  g.playerTwo.energy(5);
  g.playerTwo.play(id);
  g.settle();
  return id;
}
describe("Ravenbloom Prefect", () => {
  it.each([gear, porobot])("banishes itself as a cost before banishing enemy gear %s", (card) => {
    const g = setup(card),
      self = g.id("p1", prefect, "board");
    const id = playEnemy(g, card);
    expect(g.state.prompt?.type).toBe("targets");
    const action = { type: "chooseTargets" as const, targets: [], payCost: true, costs: [[self]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(self).zone).toBe("banished");
    expect(g.card(id).zone).toBe("board");
    g.settle();
    expect(g.card(id).zone).toBe("banished");
  });
  it("can decline without banishing either permanent", () => {
    const g = setup(),
      self = g.id("p1", prefect, "board"),
      id = playEnemy(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.card(self).zone).toBe("board");
    expect(g.card(id).zone).toBe("board");
  });
  it("cannot substitute another friendly unit for the self-banish cost", () => {
    const g = setup();
    playEnemy(g);
    const before = g.state;
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [],
      payCost: true,
      costs: [[g.id("p1", unit, "board")]],
    });
    expect(g.state).toEqual(before);
  });
  it("does not trigger on a friendly gear or an enemy unit without the gear type", () => {
    const g = setup(unit);
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", gear, "hand"));
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    playEnemy(g, unit);
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
});
