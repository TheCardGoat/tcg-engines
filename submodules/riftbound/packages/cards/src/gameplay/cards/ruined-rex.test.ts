import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const rex = "unl-067-219";
const unit = "ogn-088-298";
const vengeance = "ogn-229-298";
const rune = "ogn-214-298";

describe("Ruined Rex", () => {
  it("deals 4 to an enemy unit when it dies", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [vengeance],
        board: [
          { cardId: rex },
          { cardId: unit },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }] },
    });
    const source = game.id("p1", rex, "board");
    const friendly = game.id("p1", unit, "board");
    const enemy = game.id("p2", unit, "board");
    game.energy("p1", 4);
    game.power("p1", rune, 2);
    game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[source]] });
    game.resolveChain();
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[friendly]] });
    game.playerOne.chooseTargets([[enemy]]);
    game.resolveChain();
    expect(game.state.cards[enemy].damage).toBe(4);
    expect(game.state.cards[friendly].damage ?? 0).toBe(0);
  });
});
