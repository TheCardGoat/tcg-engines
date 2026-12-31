import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { hold } from "../testing/field-trigger.ts";
describe("Grove of the God-Willow", () => {
  it("draws when held, in addition to the normal turn draw", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] } },
      ["ogn-280-298", "ogn-278-298"],
    );
    hold(game);
    expect(game.state.players.p1.hand).toHaveLength(2);
  });
});
