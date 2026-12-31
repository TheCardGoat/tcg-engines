import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const field = "rad-062-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298",
  calm = "ogn-042-298",
  blind = "rad-044-167";
const resources = (cardId = rune) => Array.from({ length: 12 }, () => ({ cardId }));

describe("Gravity Field", () => {
  it("can be deployed to a battlefield but not played to base", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [field], board: resources(rune) } });
    const card = g.id("p1", field, "hand");
    g.energy("p1", 5);
    g.power("p1", rune);
    g.playerOne.expectFailure({ type: "play", card, location: "p1:base" });
    g.playerOne.play(card, { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.cards[card].location).toBe("battlefield:0");
  });
  it.each([1, 2])("charges one payment per group, stacking %s Fields", (count) => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [...resources(), { cardId: unit }, { cardId: unit }] },
        p2: {
          board: Array.from({ length: count }, () => ({
            cardId: field,
            location: "battlefield:0" as const,
          })),
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const cards = g.ids("p1", unit, "board"),
      action = { type: "move" as const, cards, destination: "battlefield:0" as const };
    g.playerOne.expectFailure(action);
    g.playerOne.energy(count);
    g.playerOne.expectFailure(action);
    g.playerOne.power(rune, count);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    for (const id of cards)
      expect(g.card(id)).toMatchObject({ location: "battlefield:0", ready: false });
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not tax friendly movement or other battlefields", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: unit }, { cardId: field, location: "battlefield:0" }] },
        p2: { board: [{ cardId: field, location: "battlefield:1" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    expect(g.playerOne.state.energy).toBe(0);
  });
  it.each([false, true])("offers resolving movement payment and honors pay=%s", (pay) => {
    const g = new RiftboundTestEngine(
      {
        p1: { hand: [blind], board: resources(calm) },
        p2: { board: [{ cardId: field, location: "battlefield:0" }, { cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p2", unit, "board");
    g.playerOne.energy(4);
    g.playerOne.power(calm, 2);
    g.playerOne.play(g.id("p1", blind, "hand"), { location: "battlefield:0" });
    g.settle();
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.state.prompt).toMatchObject({
      type: "effectPayment",
      player: "p1",
      cost: { energy: 1, power: 1 },
    });
    if (pay) {
      g.playerOne.energy(1);
      g.playerOne.power(calm, 1);
    }
    const action = { type: "payEffect" as const, pay };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target).location).toBe(pay ? "battlefield:0" : "p2:base");
  });
  it("draws when Deploy is killed by the opponent holding here", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: field, location: "battlefield:0" }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", field, "board"),
      count = g.playerOne.state.hand.length;
    g.playerOne.endTurn();
    g.settle();
    expect(g.card(id).zone).toBe("trash");
    expect(g.playerOne.state.hand).toHaveLength(count + 1);
  });
});

it("declining one taxed destination preserves the untaxed move in a multi-destination instruction", () => {
  const g = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-199-298"],
        board: [...resources(), { cardId: unit, location: "battlefield:0" }],
      },
      p2: { board: [{ cardId: field, location: "battlefield:0" }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const target = g.id("p1", unit, "board");
  g.playerOne.energy(2);
  g.playerOne.play(g.id("p1", "ogn-199-298", "hand"));
  g.settle();
  g.playerOne.chooseTargets([[target]]);
  g.settle();
  expect(g.state.prompt?.type).toBe("effectPayment");
  g.playerOne.payEffect(false);
  g.settle();
  expect(g.card(target).location).toBe("p1:base");
  expect(g.card(g.id("p1", "ogn-199-298", "board")).location).toBe("p1:base");
});
