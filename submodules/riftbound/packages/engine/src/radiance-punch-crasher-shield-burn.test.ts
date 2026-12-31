import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "./index.ts";
const punch = "rad-121-167",
  crasher = "rad-122-167",
  shield = "rad-123-167",
  burn = "rad-124-167",
  dog = "rad-119-167",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  rune = "ogn-214-298";
const resources = () => Array.from({ length: 16 }, () => ({ cardId: rune }));

describe("One-Two Punch", () => {
  it.each([0, 1])(
    "buffs only once and stuns the enemy, with correct target ownership: %s",
    (buff) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [punch], board: [...resources(), { cardId: unit, buff }] },
        p2: { board: [{ cardId: unit }] },
      });
      const friend = g.id("p1", unit, "board"),
        enemy = g.id("p2", unit, "board"),
        card = g.id("p1", punch, "hand");
      g.playerOne.energy(3);
      const action = { type: "play" as const, card, targets: [[friend], [enemy]] };
      g.playerOne.expectFailure({ ...action, targets: [[enemy], [friend]] });
      g.playerOne.expectFailure({ ...action, targets: [[friend], []] });
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.card(friend).buff).toBe(1);
      expect(g.card(enemy).stunned).toBe(true);
      g.playerOne.endTurn();
      g.settle();
      expect(g.card(friend).buff).toBe(1);
      expect(g.card(enemy).stunned).toBeFalsy();
    },
  );
});
describe("Party Crasher", () => {
  it.each([0, 2, 10])(
    "discounts one per friendly exhausted unit, with an Energy floor and Power retained: %s",
    (count) => {
      const g = new RiftboundTestEngine({
        p1: {
          hand: [crasher],
          board: [
            ...resources(),
            { cardId: unit },
            ...Array.from({ length: count }, () => ({ cardId: unit, ready: false })),
            { cardId: gear, ready: false },
          ],
        },
        p2: {
          board: [
            { cardId: unit, ready: false },
            { cardId: unit, ready: false },
          ],
        },
      });
      const card = g.id("p1", crasher, "hand");
      g.playerOne.energy(Math.max(0, 9 - count));
      g.playerOne.expectFailure({ type: "play", card });
      g.playerOne.power(rune, 1);
      g.playerOne.play(card);
      g.settle();
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.playerOne.state.power.order ?? 0).toBe(0);
      expect(keyword(g.state, g.card(card), "tank")).toBe(1);
    },
  );
});
it("Protector's Shield Quick-Draws as a Reaction and Equips after being detached", () => {
  const g = new RiftboundTestEngine(
    {
      p1: {
        hand: [shield, "ogn-058-298", "ogn-104-298"],
        board: [...resources(), { cardId: unit }, { cardId: unit }],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const [first, second] = g.ids("p1", unit, "board"),
    card = g.id("p1", shield, "hand");
  g.playerOne.energy(4);
  g.playerOne.power(rune, 1);
  g.playerOne.play(g.id("p1", "ogn-058-298", "hand"), { targets: [[first]] });
  if (g.state.priority !== "p1") g.pass();
  g.playerOne.play(card);
  g.settle();
  g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", unit, "board")]] });
  g.playerOne.chooseTargets([[first]]);
  g.settle();
  expect(g.card(card).attachedTo?.id).toBe(first);
  expect(keyword(g.state, g.card(first), "tank")).toBe(1);
  expect(g.might(first)).toBe(7);
  const action = { type: "activate" as const, card, ability: 0, targets: [[second]] };
  g.playerOne.expectFailure(action);
  g.playerOne.energy(1);
  g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[first]] });
  g.settle();
  expect(g.card(card).attachedTo).toBeUndefined();
  g.playerOne.expectFailure(action);
  g.playerOne.energy(1);
  g.act("p1", action);
  g.settle();
  expect(g.card(card).attachedTo?.id).toBe(second);
  expect(keyword(g.state, g.card(first), "tank")).toBe(0);
  expect(keyword(g.state, g.card(second), "tank")).toBe(1);
  expect(g.might(second)).toBe(5);
});
describe("Burn Away", () => {
  it.each(["threeMight", "fourMight", "gear"] as const)(
    "banishes a legal object then Burns two: %s",
    (kind) => {
      const targetCard = kind === "gear" ? gear : dog,
        g = new RiftboundTestEngine({
          p1: { hand: [burn], deck: [unit, unit, unit], board: resources() },
          p2: { board: [{ cardId: targetCard, buff: kind === "fourMight" ? 1 : 0 }] },
        }),
        target = g.id("p2", targetCard, "board"),
        top = g.playerOne.state.deck.slice(0, 2);
      g.playerOne.energy(3);
      g.playerOne.power(rune, 1);
      const action = { type: "play" as const, card: g.id("p1", burn, "hand"), targets: [[target]] };
      if (kind === "fourMight") {
        g.playerOne.expectFailure(action);
        expect(g.playerOne.state.deck).toHaveLength(3);
        return;
      }
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.card(target).zone).toBe("banished");
      for (const id of top) expect(g.card(id).zone).toBe("trash");
      expect(g.ids("p2", "unl-t02", "board")).toHaveLength(0);
      expect(g.playerOne.state.deck).toHaveLength(1);
    },
  );
  it("still Burns two if its chosen unit returns to hand in response", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [burn], deck: [unit, unit, unit], board: resources() },
      p2: { hand: ["ogn-104-298"], board: [...resources(), { cardId: dog }] },
    });
    const target = g.id("p2", dog, "board"),
      top = g.playerOne.state.deck.slice(0, 2);
    g.playerOne.energy(3);
    g.playerOne.power(rune, 1);
    g.playerOne.play(g.id("p1", burn, "hand"), { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", "ogn-104-298", "hand"), { targets: [[target]] });
    g.settle();
    expect(g.card(target).zone).toBe("hand");
    for (const id of top) expect(g.card(id).zone).toBe("trash");
  });
});
