import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const sage = "ogs-005-024";
const enemy = "ogn-088-298";

describe("Zephyr Sage", () => {
  it.each([true, false])(
    "gets Shield while defending but not attacking: defending=%s",
    (defending) => {
      const game = new RiftboundTestEngine(
        defending
          ? {
              p1: { board: [{ cardId: enemy }] },
              p2: { board: [{ cardId: sage, location: "battlefield:0" }] },
            }
          : {
              p1: { board: [{ cardId: sage }] },
              p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
            },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = game.id(defending ? "p2" : "p1", sage, "board");
      const before = might(game.state, game.state.cards[source]);
      game.playerOne.move([game.id("p1", defending ? enemy : sage, "board")], "battlefield:0");
      for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
      expect(game.state.prompt?.type).toBe("damage");
      expect(might(game.state, game.state.cards[source])).toBe(before + (defending ? 1 : 0));
    },
  );
});
