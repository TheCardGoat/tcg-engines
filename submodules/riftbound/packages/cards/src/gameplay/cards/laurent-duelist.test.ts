import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might } from "../../../../engine/src/index.ts";

const duelist = "sfd-156-221";
const enemy = "ogn-088-298";

describe("Laurent Duelist", () => {
  it.each([true, false])(
    "gets Assault 2 while attacking but not defending: attacking=%s",
    (attacking) => {
      const game = new RiftboundTestEngine(
        attacking
          ? {
              p1: { board: [{ cardId: duelist }] },
              p2: { board: [{ cardId: enemy, location: "battlefield:0" }] },
            }
          : {
              p1: { board: [{ cardId: enemy }] },
              p2: { board: [{ cardId: duelist, location: "battlefield:0" }] },
            },
        ["ogn-278-298", "ogn-278-298"],
      );
      const source = game.id(attacking ? "p1" : "p2", duelist, "board");
      const before = might(game.state, game.state.cards[source]);
      game.playerOne.move([game.id("p1", attacking ? duelist : enemy, "board")], "battlefield:0");
      for (let i = 0; i < 20 && !game.state.prompt; i++) game.pass();
      expect(game.state.prompt?.type).toBe("damage");
      expect(might(game.state, game.state.cards[source])).toBe(before + (attacking ? 2 : 0));
    },
  );
});
