import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hold } from "../testing/field-trigger.ts";
describe("Shadow Temple", () => {
  it("puts the top three cards of its controller's deck into the trash when held", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] } },
      ["ven-165-166", "ogn-278-298"],
    );
    const top = game.state.players.p1.deck.slice(0, 3);
    hold(game);
    expect(game.state.players.p1.trash).toEqual(top);
  });
});
