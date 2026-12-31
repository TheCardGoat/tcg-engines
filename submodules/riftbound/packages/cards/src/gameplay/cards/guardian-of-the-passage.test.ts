import { describe, expect, it } from "vitest";

import { card, small, gear, setup, choose } from "../testing/spiritforged-units.ts";

describe("Guardian of the Passage", () => {
  it.each([small, gear])(
    "Guardian of the Passage can recover %s on hold but cannot recover a spell",
    (recover) => {
      const game = setup(
        {
          board: [{ cardId: card(35), location: "battlefield:0" }],
          trash: [small, gear, "ogn-058-298"],
        },
        { trash: [gear] },
      );
      game.playerOne.endTurn();
      game.playerTwo.endTurn();
      expect(game.state.prompt?.type).toBe("targets");
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[game.id("p1", "ogn-058-298", "trash")]],
      });
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[game.id("p2", gear, "trash")]],
      });
      const id = game.id("p1", recover, "trash");
      choose(game, [[id]]);
      expect(game.state.cards[id].zone).toBe("hand");
      expect(game.state.players.p1.hand).toHaveLength(2);
    },
  );
});
