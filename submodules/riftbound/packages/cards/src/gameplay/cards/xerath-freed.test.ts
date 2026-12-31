import { describe, expect, it } from "vitest";
import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

const xerath = "unl-026-219";
const target = "ogn-088-298";
const rune = "ogn-007-298";

describe("Xerath, Freed", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "uses its ability only at a battlefield: %s",
    (location) => {
      const game = new RiftboundTestEngine({
        p1: { board: [{ cardId: xerath, location }, { cardId: rune }] },
        p2: { board: [{ cardId: target }] },
      });
      const source = game.id("p1", xerath, "board");
      const victim = game.id("p2", target, "board");
      game.power("p1", rune);
      const action = { type: "activate" as const, card: source, ability: 0, targets: [[victim]] };
      if (location === "p1:base") {
        game.playerOne.expectFailure(action);
        expect(game.state.cards[victim].damage ?? 0).toBe(0);
        return;
      }
      game.act("p1", action);
      game.resolveChain();
      expect(game.state.cards[source].ready).toBe(false);
      expect(game.state.cards[victim].damage).toBe(3);
      game.playerOne.expectFailure(action);
    },
  );
});
