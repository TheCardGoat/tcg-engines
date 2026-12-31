import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const rookie = "ogn-136-298";
const unit = "ogn-219-298";
const rune = "ogn-126-298";

describe("Pit Rookie", () => {
  it("buffs another friendly unit when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [rookie],
        board: [{ cardId: unit }, ...Array.from({ length: 2 }, () => ({ cardId: rune }))],
      },
      p2: { board: [{ cardId: unit }] },
    });
    const friend = game.id("p1", unit, "board");
    const enemy = game.id("p2", unit, "board");
    game.energy("p1", 2);
    game.playerOne.play(game.id("p1", rookie, "hand"));
    game.resolveChain();
    const source = game.id("p1", rookie, "board");
    for (const invalid of [source, enemy]) {
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[invalid]] });
    }
    game.playerOne.chooseTargets([[friend]]);
    game.resolveChain();
    expect(game.state.cards[friend].buff).toBe(1);
    expect(game.state.cards[enemy].buff ?? 0).toBe(0);
  });
});
