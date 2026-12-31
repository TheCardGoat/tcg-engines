import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";
import { conquer } from "../testing/field-trigger.ts";
describe("Seat of Power", () => {
  it.each([false, true])("draws for another controlled battlefield: %s", (other) => {
    const unit = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: unit },
            ...(other ? [{ cardId: unit, location: "battlefield:1" as const }] : []),
          ],
        },
      },
      ["sfd-217-221", "ogn-278-298"],
    );
    const attacker = game
      .ids("p1", unit, "board")
      .find((id) => game.state.cards[id].location === "p1:base")!;
    conquer(game, attacker);
    expect(game.state.players.p1.hand).toHaveLength(other ? 1 : 0);
  });
});
