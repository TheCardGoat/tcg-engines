import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, projectGame, victoryScore } from "../../../../engine/src/index.ts";

describe("Aspirant's Climb", () => {
  it.each([7, 8])(
    "Aspirant's Climb changes both victory and the final-conquer threshold (start=%s)",
    (points) => {
      const game = new RiftboundTestEngine(
        { p1: { points, board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-219-298" }] } },
        ["ogn-276-298", "ogn-297-298"],
      );
      const [first, second] = game.ids("p1", "ogn-219-298", "board");
      expect(victoryScore(game.state)).toBe(9);
      expect(projectGame(game.state).victoryScore).toBe(9);
      game.playerOne.move([first], "battlefield:0");
      game.pass();
      game.pass();
      expect(game.state.players.p1.points).toBe(8);
      expect(game.state.players.p1.hand).toHaveLength(points === 8 ? 1 : 0);
      expect(game.state.winner).toBeUndefined();
      game.playerOne.move([second], "battlefield:1");
      game.pass();
      game.pass();
      expect(game.state.winner).toBe("p1");
      expect(game.state.players.p1.points).toBe(9);
    },
  );
});
