import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const centaur = "unl-068-219";
const unit = "ogn-219-298";
const vengeance = "ogn-229-298";
const rune = "ogn-214-298";

describe("Spectral Centaur", () => {
  it.each(["p1", "p2"] as const)(
    "gains +2 this turn only when another friendly unit dies: %s",
    (owner) => {
      const game = new RiftboundTestEngine({
        p1: {
          hand: [vengeance],
          board: [
            { cardId: centaur },
            ...(owner === "p1" ? [{ cardId: unit }] : []),
            ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          ],
        },
        p2: { board: owner === "p2" ? [{ cardId: unit }] : [] },
      });
      const source = game.id("p1", centaur, "board");
      const victim = game.id(owner, unit, "board");
      const before = might(game.state, game.state.cards[source]);
      game.energy("p1", 4);
      game.power("p1", rune, 2);
      game.playerOne.play(game.id("p1", vengeance, "hand"), { targets: [[victim]] });
      game.resolveChain();
      expect(might(game.state, game.state.cards[source])).toBe(before + (owner === "p1" ? 2 : 0));
      game.playerOne.endTurn();
      game.resolveChain();
      expect(might(game.state, game.state.cards[source])).toBe(before);
    },
  );
});
