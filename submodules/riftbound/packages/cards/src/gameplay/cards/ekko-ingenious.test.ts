import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { unit, resources, settle } from "../testing/radiance-champions.ts";

describe("Ekko, Ingenious", () => {
  it.each(["rad-061-167", "rad-061a-167"])(
    "returns a friendly unit as a mandatory cost for %s and can Gank",
    (ekko) => {
      const g = new RiftboundTestEngine(
        {
          p1: { hand: [ekko], board: [...resources(), { cardId: unit }] },
          p2: { board: [{ cardId: unit }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const payment = g.id("p1", unit, "board");
      g.energy("p1", 3);
      const action = { type: "play" as const, card: g.id("p1", ekko, "hand"), costs: [[payment]] };
      g.playerOne.expectFailure({ ...action, costs: [] });
      g.playerOne.expectFailure({ ...action, costs: [[g.id("p2", unit, "board")]] });
      g.act("p1", action);
      expect(g.state.cards[payment].zone).toBe("hand");
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      const id = g.id("p1", ekko, "board");
      g.playerOne.move([id], "battlefield:0");
      g.pass();
      g.pass();
      settle(g);
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      expect(g.attempt("p1", { type: "move", cards: [id], destination: "battlefield:1" }).ok).toBe(
        true,
      );
    },
  );
});
