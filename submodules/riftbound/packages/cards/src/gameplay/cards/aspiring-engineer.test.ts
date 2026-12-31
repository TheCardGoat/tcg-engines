import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const engineer = "sfd-061-221";
const gear = "ogn-163-298";
const unit = "ogn-219-298";
const rune = "ogn-089-298";

describe("Aspiring Engineer", () => {
  it("returns a gear from its controller's trash when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [engineer],
        trash: [gear, unit],
        board: Array.from({ length: 4 }, () => ({ cardId: rune })),
      },
      p2: { trash: [gear] },
    });
    const ownGear = game.id("p1", gear, "trash");
    const ownUnit = game.id("p1", unit, "trash");
    const enemyGear = game.id("p2", gear, "trash");
    game.energy("p1", 3);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", engineer, "hand"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    for (const invalid of [ownUnit, enemyGear]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[invalid]] });
    }
    game.playerOne.chooseTargets([[ownGear]]);
    game.resolveChain();
    expect(game.state.cards[ownGear].zone).toBe("hand");
    expect(game.state.cards[enemyGear].zone).toBe("trash");
  });
});
