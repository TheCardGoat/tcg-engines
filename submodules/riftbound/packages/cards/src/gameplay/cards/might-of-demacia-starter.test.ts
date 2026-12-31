import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
describe("Might of Demacia, Starter", () => {
  it.each([3, 4])("draws on conquest only with four local units: %i", (count) => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogs-023-024",
          board: Array.from({ length: count }, () => ({ cardId: unit })),
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    game.playerOne.move(game.ids("p1", unit, "board"), "battlefield:0");
    game.pass();
    game.pass();
    game.resolveChain();
    expect(game.state.players.p1.hand).toHaveLength(count === 4 ? 2 : 0);
  });
});
