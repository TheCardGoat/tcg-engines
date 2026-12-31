import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const rex = "ogn-092-298";
const unit = "ogn-219-298";
const largeUnit = "ogn-088-298";
const rune = "ogn-089-298";

describe("Riptide Rex", () => {
  it("deals 6 to an enemy at a battlefield when played", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [rex], board: Array.from({ length: 8 }, () => ({ cardId: rune })) },
      p2: { board: [{ cardId: unit }, { cardId: largeUnit, location: "battlefield:0" }] },
    });
    const atBase = game.id("p2", unit, "board");
    const atBattlefield = game.id("p2", largeUnit, "board");
    game.energy("p1", 6);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", rex, "hand"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[atBase]] });
    game.playerOne.chooseTargets([[atBattlefield]]);
    game.resolveChain();
    expect(game.state.cards[atBattlefield]).toMatchObject({ zone: "board", damage: 6 });
    expect(game.state.cards[atBase].zone).toBe("board");
  });
});
