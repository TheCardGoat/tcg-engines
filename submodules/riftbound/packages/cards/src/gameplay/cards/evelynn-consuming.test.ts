import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { unit, rune, draw, resources, settle, fight } from "../testing/evelynn-consuming-jarvan.ts";

describe("Evelynn, Consuming", () => {
  it.each(["rad-090-167", "rad-090a-167"])(
    "Ambushes a friendly field as a Reaction: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-058-298"], board: [...resources(), { cardId: unit }] },
          p2: {
            hand: [cardId],
            board: [...resources(), { cardId: unit, location: "battlefield:0" }],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.energy("p1", 2);
      g.playerOne.play(g.id("p1", "ogn-058-298", "hand"), {
        targets: [[g.id("p1", unit, "board")]],
      });
      if (g.state.priority !== "p2") g.pass();
      g.energy("p2", 5);
      g.power("p2", rune, 1);
      const action = {
        type: "play" as const,
        card: g.id("p2", cardId, "hand"),
        location: "battlefield:0" as const,
      };
      g.playerTwo.expectFailure({ ...action, location: "p2:base" });
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
      g.act("p2", action);
      expect(g.state.cards[action.card]).toMatchObject({
        zone: "board",
        location: "battlefield:0",
        ready: false,
      });
    },
  );
  it.each(["rad-090-167", "rad-090a-167"])(
    "readies and gains temporary Might for a Hidden card: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [draw],
            board: [
              ...resources(),
              { cardId, ready: false },
              { cardId: unit, location: "battlefield:0" },
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const id = g.id("p1", cardId, "board"),
        hidden = g.id("p1", draw, "hand");
      g.power("p1", rune, 1);
      g.playerOne.hide(hidden, "battlefield:0");
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      settle(g);
      // Exhaust through movement so the trigger must actually ready Evelynn.
      g.playerOne.move([id], "battlefield:1");
      settle(g);
      fight(g);
      expect(g.state.cards[id].ready).toBe(false);
      g.playerOne.play(hidden);
      settle(g);
      expect(g.state.cards[id].ready).toBe(true);
      expect(might(g.state, g.state.cards[id])).toBe(6);
      g.playerOne.endTurn();
      settle(g);
      expect(might(g.state, g.state.cards[id])).toBe(5);
    },
  );
  it("does not trigger for a card played from hand", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [unit], board: [...resources(), { cardId: "rad-090-167", ready: false }] },
    });
    const id = g.id("p1", "rad-090-167", "board");
    g.energy("p1", 4);
    g.playerOne.play(g.id("p1", unit, "hand"));
    settle(g);
    expect(g.state.cards[id].ready).toBe(false);
    expect(might(g.state, g.state.cards[id])).toBe(5);
  });
});
