import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import { simian, bomb, settle } from "../testing/radiance-chaos-early.ts";

describe("Explosimian", () => {
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "plays all three Bombs to one chosen field on hold: %s",
    (location) => {
      const g = new RiftboundTestEngine(
        { p1: { board: [{ cardId: simian, location: "battlefield:0" }] } },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      settle(g);
      expect(g.state.prompt).toMatchObject({ type: "token", amount: 3 });
      g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
      const action = { type: "chooseLocation" as const, location };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      settle(g);
      const ids = g.ids("p1", bomb, "board");
      expect(ids).toHaveLength(3);
      for (const id of ids) expect(g.state.cards[id]).toMatchObject({ location, ready: true });
      expect(g.state.prompt).toBeUndefined();
    },
  );
});
