import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, might } from "../../../../engine/src/index.ts";
import { riven, unit, recruit, settle, close } from "../testing/riven-transpositionist-poster.ts";

describe("Riven, Deserter", () => {
  it.each([riven, "rad-114a-167"])(
    "counts other friendly exhaustion events individually, including tokens: %s",
    (cardId) => {
      const g = new RiftboundTestEngine(
        { p1: { board: [{ cardId }, { cardId: unit }, { cardId: recruit }] } },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = g.id("p1", cardId, "board");
      g.playerOne.move([g.id("p1", unit, "board"), g.id("p1", recruit, "board")], "battlefield:0");
      settle(g);
      expect(might(g.state, g.state.cards[source])).toBe(7);
      close(g);
      g.playerOne.move([source], "battlefield:1");
      settle(g);
      expect(might(g.state, g.state.cards[source])).toBe(7);
      close(g);
      g.playerOne.endTurn();
      settle(g);
      expect(might(g.state, g.state.cards[source])).toBe(5);
    },
  );
  it.each([false, true])(
    "can exhaust itself or another friendly unit to ready an enemy, once per turn: %s",
    (self) => {
      const g = new RiftboundTestEngine({
        p1: { board: [{ cardId: riven }, { cardId: unit }] },
        p2: { board: [{ cardId: unit, ready: false }] },
      });
      const source = g.id("p1", riven, "board"),
        cost = self ? source : g.id("p1", unit, "board"),
        enemy = g.id("p2", unit, "board"),
        action = {
          type: "activate" as const,
          card: source,
          ability: 0,
          targets: [[enemy]],
          costs: [[cost]],
        };
      g.playerOne.expectFailure({ ...action, costs: [[enemy]] });
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[enemy].ready).toBe(true);
      expect(might(g.state, g.state.cards[source])).toBe(self ? 5 : 6);
      g.playerOne.expectFailure(action);
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      settle(g);
      expect(g.attempt("p1", action).ok).toBe(true);
    },
  );
});
