import { describe, expect, it } from "vitest";

import { projectGame, keyword } from "../../../../engine/src/index.ts";

import {
  anomaly,
  sivir,
  runes,
  setup,
  settle,
  activate,
  strength,
  spent,
} from "../testing/resource-conversion.ts";

describe("gains Might and", () => {
  it.each([sivir, "sfd-143a-221"])(
    "gains Might and Ganking at two Power, rather than when generating it (%s)",
    (id) => {
      const game = setup({
        board: [{ cardId: id, location: "battlefield:0" }, { cardId: anomaly }],
      });
      const target = game.id("p1", id, "board");
      game.power("p1", runes.mind, 2);
      expect(strength(game, target)).toBe(4);
      expect(spent(game)).toBe(0);
      activate(game, anomaly);
      game.playerOne.payPower(2);
      expect(strength(game, target)).toBe(6);
      expect(keyword(game.state, game.state.cards[target], "ganking")).toBe(1);
      expect(projectGame(game.state, "p2").players.p1.powerSpentThisTurn).toBe(2);
      game.playerOne.move([target], "battlefield:1");
      expect(game.state.cards[target].location).toBe("battlefield:1");
    },
  );
  it.each([false, true])(
    "counts its own base and Accelerate payments (accelerate=%s)",
    (accelerate) => {
      const game = setup({ hand: [sivir] });
      game.energy("p1", accelerate ? 5 : 4);
      game.power("p1", runes.chaos, accelerate ? 2 : 1);
      const card = game.id("p1", sivir, "hand");
      game.playerOne.play(card, { accelerate });
      settle(game);
      expect(game.state.cards[card].ready).toBe(accelerate);
      expect(strength(game, card)).toBe(accelerate ? 6 : 4);
      expect(spent(game)).toBe(accelerate ? 2 : 1);
    },
  );
});
