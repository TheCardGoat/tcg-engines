import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword, might } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
const ekko = "rad-021-167",
  rune = "ogn-007-298",
  discard = "ogn-219-298";
function setup(cardId = ekko) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [discard],
        board: [
          { cardId, location: "battlefield:0", ready: false, buff: 1, damage: 2 },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: { hand: [discard] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function settle(g: RiftboundTestEngine) {
  g.settle({ maxActions: 60 });
}
describe("Ekko, Revolutionary", () => {
  it("gets Assault only while attacking", () => {
    expectCombatMightKeyword(ekko, "assault", 1);
  });
  it.each([ekko, "rad-021a-167", "rad-177-167"])(
    "replays %s ready at base as a fresh unit",
    (cardId) => {
      const g = setup(cardId),
        id = g.id("p1", cardId, "board"),
        payment = g.id("p1", discard, "hand"),
        version = g.state.cards[id].version;
      g.energy("p1", 1);
      g.power("p1", rune);
      g.playerOne.activate(id, 0, { costs: [[payment]] });
      expect(g.state.cards[payment].zone).toBe("trash");
      expect(g.state.players.p1.energy).toBe(0);
      settle(g);
      expect(g.state.cards[id].zone).toBe("chain");
      expect(g.state.prompt?.type).toBe("finalizePlay");
      g.playerOne.expectFailure({ type: "play", card: id, location: "battlefield:0" });
      g.playerOne.expectFailure({ type: "cancelPlay" });
      const action = { type: "play" as const, card: id, location: "p1:base" as const };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[id]).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: true,
        buff: 0,
        damage: 0,
      });
      expect(g.state.cards[id].version).toBeGreaterThan(version);
      expect(might(g.state, g.state.cards[id])).toBe(4);
      expect(keyword(g.state, g.state.cards[id], "assault")).toBe(1);
    },
  );
  it("requires both resources and a card from the controller's hand", () => {
    const g = setup(),
      id = g.id("p1", ekko, "board"),
      payment = g.id("p1", discard, "hand");
    const action = { type: "activate" as const, card: id, ability: 0, costs: [[payment]] };
    g.playerOne.expectFailure(action);
    g.energy("p1", 1);
    g.playerOne.expectFailure(action);
    g.power("p1", rune);
    for (const costs of [[], [[id]], [[g.id("p2", discard, "hand")]]])
      g.playerOne.expectFailure({ ...action, costs });
    expect(g.state.cards[payment].zone).toBe("hand");
    expect(g.state.cards[id].zone).toBe("board");
  });
});
