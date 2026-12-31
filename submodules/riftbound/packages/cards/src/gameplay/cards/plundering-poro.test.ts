import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Plundering Poro", () => {
  it("plays an exhausted Gold on conquest", () => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "sfd-069-221" }] } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    game.playerOne.move([game.id("p1", "sfd-069-221", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.resolveChain();
    const gold = game.ids("p1", "sfd-t03", "board");
    expect(gold).toHaveLength(1);
    expect(game.state.cards[gold[0]]).toMatchObject({ location: "p1:base", ready: false });
  });
});
