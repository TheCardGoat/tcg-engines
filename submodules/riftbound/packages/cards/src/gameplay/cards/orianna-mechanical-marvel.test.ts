import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const ori = "rad-068-167",
  gear = "rad-046-167",
  orb = "ogn-090-298",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
const resources = () => Array.from({ length: 32 }, () => ({ cardId: rune }));
function setup(cardId = ori, location: "battlefield:0" | "p1:base" = "battlefield:0", count = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [orb, gear, gear, unit],
        board: [...resources(), ...Array.from({ length: count }, () => ({ cardId, location }))],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function discount(g: RiftboundTestEngine, cardId = ori) {
  return g
    .ids("p1", cardId, "board")
    .map((id) => `${id}:${g.card(id).version}:playDiscount:native`);
}

describe("Orianna, Mechanical Marvel", () => {
  it.each([ori, "rad-068a-167"])(
    "optionally reduces gear Energy and Power once per turn: %s",
    (cardId) => {
      const g = setup(cardId);
      g.playerOne.energy(1);
      g.playerOne.play(g.id("p1", orb, "hand"));
      g.settle();
      g.playerOne.energy(7);
      const playDiscounts = discount(g, cardId),
        action = { type: "play" as const, card: g.id("p1", gear, "hand"), playDiscounts };
      expect([...suggestedActions(g.state, "p1")]).toEqual(
        expect.arrayContaining([expect.objectContaining(action)]),
      );
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.playerOne.state.energy).toBe(0);
      g.playerOne.expectFailure({ ...action, card: g.id("p1", gear, "hand") });
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      g.playerOne.energy(7);
      g.playerOne.play(g.id("p1", gear, "hand"), { playDiscounts: discount(g, cardId) });
      g.settle();
      expect(g.ids("p1", gear, "board")).toHaveLength(2);
    },
  );
  it("does not apply from base or to non-gear plays", () => {
    const g = setup(ori, "p1:base");
    g.playerOne.energy(7);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", gear, "hand"),
      playDiscounts: discount(g),
    });
    const active = setup();
    active.playerOne.energy(4);
    active.playerOne.expectFailure({
      type: "play",
      card: active.id("p1", unit, "hand"),
      playDiscounts: discount(active),
    });
  });
  it("lets separate sources stack and rejects duplicate selections", () => {
    const g = setup(ori, "battlefield:0", 2);
    g.playerOne.energy(6);
    const playDiscounts = discount(g),
      action = { type: "play" as const, card: g.id("p1", gear, "hand"), playDiscounts };
    g.playerOne.expectFailure({ ...action, playDiscounts: [playDiscounts[0], playDiscounts[0]] });
    g.act("p1", action);
    g.settle();
    expect(g.playerOne.state.energy).toBe(0);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", orb, "hand"),
      playDiscounts: [playDiscounts[1]],
    });
  });
  it("can preserve each source’s use independently", () => {
    const g = setup(ori, "battlefield:0", 2),
      ids = discount(g);
    g.playerOne.play(g.id("p1", orb, "hand"), { playDiscounts: [ids[0]] });
    g.settle();
    g.playerOne.energy(7);
    g.playerOne.play(g.id("p1", gear, "hand"), { playDiscounts: [ids[1]] });
    g.settle();
    expect(g.playerOne.state.energy).toBe(0);
  });
});
