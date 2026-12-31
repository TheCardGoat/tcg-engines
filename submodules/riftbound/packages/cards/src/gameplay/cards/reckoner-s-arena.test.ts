import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hold } from "../testing/field-trigger.ts";
describe("Reckoner's Arena", () => {
  it("activates a unit's conquer effect when held", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "sfd-069-221", location: "battlefield:0" }] } },
      ["ogn-286-298", "ogn-278-298"],
    );
    hold(game);
    const gold = game.ids("p1", "sfd-t03", "board");
    expect(gold).toHaveLength(1);
    expect(game.state.cards[gold[0]].ready).toBe(false);
  });
});
