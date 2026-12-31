import { describe, expect, it } from "vitest";
import { expectDeflectPayment } from "../testing/keywords.ts";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
import {
  devourer,
  unit,
  rune,
  resources,
  settle,
} from "../testing/radiance-devourer-spirit-display-outrider.ts";

describe("Dune Devourer", () => {
  it("requires extra Power when an opponent targets it", () => {
    expectDeflectPayment(devourer);
  });
  it.each([false, true])(
    "optional sacrifice reduces only Energy and triggers the sacrificed Dog's Deathknell: %s",
    (pay) => {
      const g = new RiftboundTestEngine({
        p1: { hand: [devourer], board: [...resources(), { cardId: "rad-119-167" }] },
        p2: { board: [{ cardId: unit }] },
      });
      const payment = g.id("p1", "rad-119-167", "board"),
        card = g.id("p1", devourer, "hand"),
        costs = pay ? [[payment]] : [];
      g.energy("p1", pay ? 5 : 7);
      g.playerOne.expectFailure({ type: "play", card, costs });
      g.power("p1", rune, 1);
      g.playerOne.expectFailure({ type: "play", card, costs: [[g.id("p2", unit, "board")]] });
      const action = { type: "play" as const, card, costs };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      expect(g.state.cards[payment].zone).toBe(pay ? "trash" : "board");
      expect(g.ids("p1", "unl-t02", "board")).toHaveLength(pay ? 1 : 0);
      expect(keyword(g.state, g.state.cards[card], "deflect")).toBe(1);
      expect(g.state.players.p1.energy).toBe(0);
    },
  );
});
