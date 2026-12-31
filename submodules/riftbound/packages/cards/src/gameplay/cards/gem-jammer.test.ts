import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const jammer = "sfd-007-221";
const unit = "ogn-219-298";
const rune = "ogn-007-298";

describe("Gem Jammer", () => {
  it("lets the chosen unit move between battlefields this turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [jammer],
          board: [
            { cardId: unit, location: "battlefield:0" },
            ...Array.from({ length: 2 }, () => ({ cardId: rune })),
          ],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = game.id("p1", unit, "board");
    const move = { type: "move" as const, cards: [target], destination: "battlefield:1" as const };
    game.playerOne.expectFailure(move);
    game.energy("p1", 2);
    game.playerOne.play(game.id("p1", jammer, "hand"));
    game.resolveChain();
    game.playerOne.chooseTargets([[target]]);
    game.resolveChain();
    game.act("p1", move);
    expect(game.state.cards[target].location).toBe("battlefield:1");
  });
});
