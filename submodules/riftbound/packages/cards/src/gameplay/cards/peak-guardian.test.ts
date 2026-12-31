import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const guardian = "ogn-223-298";
const unit = "ogn-219-298";
const rune = "ogn-214-298";

describe("Peak Guardian", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "buffs itself and friendly units here only when played at a battlefield: %s",
    (location) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: [guardian],
            board: [
              { cardId: unit },
              { cardId: unit, location: "battlefield:0" },
              ...Array.from({ length: 7 }, () => ({ cardId: rune })),
            ],
          },
          p2: { board: [{ cardId: unit, location: "battlefield:1" }] },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      const [atBase, atBattlefield] = game.ids("p1", unit, "board");
      const enemy = game.id("p2", unit, "board");
      game.energy("p1", 6);
      game.power("p1", rune);
      game.playerOne.play(game.id("p1", guardian, "hand"), { location });
      game.resolveChain();
      expect(game.state.cards[game.id("p1", guardian, "board")].buff).toBe(1);
      expect(game.state.cards[atBase].buff ?? 0).toBe(0);
      expect(game.state.cards[atBattlefield].buff ?? 0).toBe(location === "battlefield:0" ? 1 : 0);
      expect(game.state.cards[enemy].buff ?? 0).toBe(0);
    },
  );
});
