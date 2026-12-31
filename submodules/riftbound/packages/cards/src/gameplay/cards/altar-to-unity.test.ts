import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hold } from "../testing/field-trigger.ts";
describe("Altar to Unity", () => {
  it("plays a Recruit at base when held", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] } },
      ["ogn-275-298", "ogn-278-298"],
    );
    hold(game);
    const recruits = game.ids("p1", "ogn-271-298", "board");
    expect(recruits).toHaveLength(1);
    expect(game.state.cards[recruits[0]].location).toBe("p1:base");
  });
});
