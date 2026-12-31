import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";
import { bomb, demo, setup, settle } from "../testing/bomb.ts";

describe("Demolitionist", () => {
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "Demolitionist plays a ready Bomb to %s",
    (location) => {
      const g = setup();
      g.energy("p1", 2);
      g.playerOne.play(g.id("p1", demo, "hand"));
      settle(g);
      expect(g.state.prompt).toMatchObject({
        type: "token",
        cardId: bomb,
        locations: ["battlefield:0", "battlefield:1"],
      });
      g.playerOne.expectFailure({ type: "chooseLocation", location: "p1:base" });
      const a = { type: "chooseLocation" as const, location };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
      g.act("p1", a);
      settle(g);
      expect(g.ids("p1", bomb, "board")).toHaveLength(4);
      const added = g.ids("p1", bomb, "board").at(-1)!;
      expect(g.state.cards[added]).toMatchObject({ location, ready: true });
    },
  );
});
