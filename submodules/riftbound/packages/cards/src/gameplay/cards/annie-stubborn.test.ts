import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const annie = "ogs-010-024";
const spell = "ogn-104-298";
const unit = "ogn-219-298";
const rune = "ogn-166-298";

describe("Annie, Stubborn", () => {
  it("returns a friendly spell from trash when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [annie],
        trash: [spell, unit],
        board: Array.from({ length: 5 }, () => ({ cardId: rune })),
      },
      p2: { trash: [spell] },
    });
    const ownSpell = game.id("p1", spell, "trash");
    const ownUnit = game.id("p1", unit, "trash");
    const enemySpell = game.id("p2", spell, "trash");
    game.energy("p1", 4);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", annie, "hand"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    for (const invalid of [ownUnit, enemySpell]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[invalid]] });
    }
    game.playerOne.chooseTargets([[ownSpell]]);
    game.resolveChain();
    expect(game.state.cards[ownSpell].zone).toBe("hand");
    expect(game.state.cards[enemySpell].zone).toBe("trash");
  });
});
