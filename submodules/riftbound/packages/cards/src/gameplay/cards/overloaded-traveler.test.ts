import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const traveler = "rad-072-167";
const gear = "rad-073-167";
const removal = "rad-013-167";
const rune = "ogn-007-298";

describe("Overloaded Traveler", () => {
  it.each([
    ["p1", "battlefield:0", 1],
    ["p1", "battlefield:1", 0],
    ["p2", "battlefield:0", 0],
  ] as const)(
    "loses its bonus when a %s Deploy gear at %s is destroyed",
    (player, location, bonus) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [removal],
            board: [
              { cardId: traveler, location: "battlefield:0" },
              ...(player === "p1" ? [{ cardId: gear, location }] : []),
              ...Array.from({ length: 4 }, () => ({ cardId: rune })),
            ],
          },
          p2: { board: player === "p2" ? [{ cardId: gear, location }] : [] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = game.id("p1", traveler, "board");
      const target = game.id(player, gear, "board");
      const before = might(game.state, game.state.cards[source]);
      game.energy("p1", 3);
      game.power("p1", rune);
      game.playerOne.play(game.id("p1", removal, "hand"), { modes: [1], targets: [[target]] });
      game.resolveChain();
      expect(game.state.cards[target].zone).toBe("trash");
      expect(might(game.state, game.state.cards[source])).toBe(before - bonus);
    },
  );
});
