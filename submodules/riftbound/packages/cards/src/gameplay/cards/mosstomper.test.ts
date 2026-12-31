import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields } from "../testing/triggers.ts";
import { expectHunt } from "../testing/hunt.ts";
describe("Mosstomper", () => {
  it("gains two XP on conquest and hold", () => expectHunt("unl-047-219", 2));
  it.each([0, 3])("requires enemy Deflect payment at level three: %s XP", (xp) => {
    const card = "unl-047-219",
      rune = "ogn-042-298",
      spell = "ogn-058-298";
    const game = new RiftboundTestEngine(
      {
        p1: { hand: [spell], board: Array.from({ length: 3 }, () => ({ cardId: rune })) },
        p2: { xp, board: [{ cardId: card }] },
      },
      fields,
    );
    const target = game.id("p2", card),
      before = might(game.state, game.state.cards[target]);
    game.energy("p1", 2);
    const action = { type: "play" as const, card: game.id("p1", spell), targets: [[target]] };
    expect(game.attempt("p1", action).ok).toBe(xp < 3);
    if (xp >= 3) game.power("p1", rune);
    game.act("p1", action);
    game.resolveChain();
    expect(might(game.state, game.state.cards[target])).toBe(before + 2);
  });
});
