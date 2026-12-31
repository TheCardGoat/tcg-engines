import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const scout = "sfd-037-221";
const discipline = "ogn-058-298";
const rune = "ogn-042-298";

describe("Navori Scout", () => {
  it("requires an opponent to pay an extra Power to target it", () => {
    const game = new RiftboundTestEngine({
      p1: { hand: [discipline], board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
      p2: { board: [{ cardId: scout }] },
    });
    const target = game.id("p2", scout, "board");
    const before = might(game.state, game.state.cards[target]);
    game.energy("p1", 2);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline, "hand"),
      targets: [[target]],
    };
    game.playerOne.expectFailure(action);
    game.power("p1", rune);
    game.act("p1", action);
    game.resolveChain();
    expect(might(game.state, game.state.cards[target])).toBe(before + 2);
  });
});
