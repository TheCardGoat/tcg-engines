import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";
import { fields, settle } from "../testing/triggers.ts";

describe("Ahri, Inquisitive", () => {
  it.each([false, true])(
    "reduces an enemy's Might when she attacks or defends: attack=%s",
    (attacking) => {
      const card = "ogn-119-298",
        enemy = "ogn-088-298";
      const game = new RiftboundTestEngine(
        attacking
          ? {
              p1: { board: [{ cardId: card }] },
              p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
            }
          : {
              p1: { board: [{ cardId: enemy }] },
              p2: { board: [{ cardId: card, location: "battlefield:0" }] },
            },
        fields,
      );
      const target = game.id(attacking ? "p2" : "p1", enemy),
        before = might(game.state, game.state.cards[target]);
      game.playerOne.move([game.id("p1", attacking ? card : enemy)], "battlefield:0");
      game.asPlayer(attacking ? "p1" : "p2").chooseTargets([[target]]);
      settle(game);
      expect(might(game.state, game.state.cards[target])).toBe(before - 2);
    },
  );
});
