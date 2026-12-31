import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const dancer = "sfd-038-221";
const unit = "ogn-219-298";

describe("Ribbon Dancer", () => {
  it("gives another friendly unit +1 Might for the turn after moving to a battlefield", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: dancer }, { cardId: unit }] },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const source = game.id("p1", dancer, "board");
    const friend = game.id("p1", unit, "board");
    const enemy = game.id("p2", unit, "board");
    const before = might(game.state, game.state.cards[friend]);
    game.playerOne.move([source], "battlefield:0");
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    for (const invalid of [source, enemy]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[invalid]] });
    }
    game.playerOne.chooseTargets([[friend]]);
    game.resolveChain();
    expect(might(game.state, game.state.cards[friend])).toBe(before + 1);
  });
});
