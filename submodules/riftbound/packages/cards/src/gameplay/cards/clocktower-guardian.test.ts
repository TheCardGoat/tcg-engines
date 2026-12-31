import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const guardian = "rad-067-167",
  unit = "ogn-219-298",
  mage = "rad-058-167",
  vengeance = "ogn-229-298",
  mind = "ogn-089-298",
  order = "ogn-214-298";
const resources = () => [
  ...Array.from({ length: 16 }, () => ({ cardId: mind })),
  ...Array.from({ length: 6 }, () => ({ cardId: order })),
];

function setup(top = unit) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [vengeance],
        deck: [top, unit, unit],
        board: [{ cardId: guardian }, ...resources()],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function kill(g: RiftboundTestEngine) {
  g.playerOne.energy(4);
  g.playerOne.power(order, 2);
  g.playerOne.play(g.id("p1", vengeance, "hand"), { targets: [[g.id("p1", guardian, "board")]] });
  g.settle();
}
describe("Clocktower Guardian", () => {
  it("Predicts three on play with recycling and remainder ordering", () => {
    const g = new RiftboundTestEngine({
        p1: { hand: [guardian], deck: [unit, unit, unit, unit], board: resources() },
      }),
      top = g.playerOne.state.deck.slice(0, 3);
    g.playerOne.energy(8);
    g.playerOne.power(mind, 2);
    g.playerOne.play(g.id("p1", guardian, "hand"));
    g.settle();
    expect(g.state.prompt).toMatchObject({ type: "inspectDeck", cards: top, max: 3 });
    g.playerOne.chooseCards([top[0]], { order: [top[2], top[1]] });
    g.settle();
    expect(g.playerOne.state.deck.slice(0, 2)).toEqual([top[2], top[1]]);
  });
  it("Predicts three when it holds", () => {
    const g = new RiftboundTestEngine(
      { p1: { board: [{ cardId: guardian, location: "battlefield:0" }] } },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    g.settle();
    expect(g.state.prompt).toMatchObject({ type: "inspectDeck", player: "p1", max: 3 });
  });
  it("banishes directly without looking/revealing and may leave the card banished", () => {
    const g = setup(),
      top = g.playerOne.state.deck[0];
    kill(g);
    expect(g.card(top).zone).toBe("banished");
    expect(g.state.prompt?.type).toBe("choice");
    expect(
      g.state.events.filter((e) => e.type === "lookedAtDeck" || e.type === "revealed"),
    ).toHaveLength(0);
    g.playerOne.chooseOption(1);
    g.settle();
    expect(g.card(top).zone).toBe("banished");
  });
  it("plays a zero-Power unit ignoring its Energy cost", () => {
    const g = setup(),
      top = g.playerOne.state.deck[0];
    kill(g);
    g.playerOne.chooseOption(0);
    g.settle();
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.state.prompt?.type).toBe("finalizePlay");
    const action = { type: "play" as const, card: top };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(top)).toMatchObject({ zone: "board", ready: false, location: "p1:base" });
  });
  it("still requires the banished card’s Power cost", () => {
    const g = setup(mage),
      top = g.playerOne.state.deck[0];
    kill(g);
    g.playerOne.chooseOption(0);
    g.settle();
    g.playerOne.expectFailure({ type: "play", card: top });
    g.playerOne.power(mind, 1);
    g.playerOne.play(top);
    g.settle();
    g.playerOne.chooseTargets([[g.id("p2", unit, "board")]]);
    g.settle();
    expect(g.card(top).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("burns out, recycles the trash, and then banishes when its deck is empty", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [vengeance], deck: [], board: [{ cardId: guardian }, ...resources()] },
    });
    kill(g);
    expect(g.state.prompt?.type).toBe("choice");
    expect(g.state.events.filter((e) => e.type === "burnout")).toHaveLength(1);
    expect(g.playerTwo.state.points).toBe(1);
    expect(
      Object.values(g.state.cards).filter(
        (card) => card.zone === "banished" && card.owner === "p1",
      ),
    ).toHaveLength(1);
  });
});
