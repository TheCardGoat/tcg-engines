import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const monk = "ogn-141-298";
const unit = "ogn-219-298";
const rune = "ogn-126-298";

describe("Kinkou Monk", () => {
  it("buffs up to two other friendly units when played", () => {
    const game = new RiftboundTestEngine({
      p1: {
        hand: [monk],
        board: [
          { cardId: unit },
          { cardId: unit },
          ...Array.from({ length: 5 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }] },
    });
    const targets = game.ids("p1", unit, "board");
    const enemy = game.id("p2", unit, "board");
    game.energy("p1", 4);
    game.power("p1", rune);
    game.playerOne.play(game.id("p1", monk, "hand"));
    game.resolveChain();
    expect(game.state.prompt?.type).toBe("targets");
    const source = game.id("p1", monk, "board");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[source]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    game.playerOne.chooseTargets([targets]);
    game.resolveChain();
    for (const id of targets) expect(game.state.cards[id].buff).toBe(1);
    expect(game.state.cards[enemy].buff ?? 0).toBe(0);
  });
});
