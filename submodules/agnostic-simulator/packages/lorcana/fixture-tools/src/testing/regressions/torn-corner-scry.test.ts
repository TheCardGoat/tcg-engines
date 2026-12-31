// CR 6.2.3, 6.2.4 and 6.1.11.1: trigger from the deck, check Photo at
// resolution, and play the same Corner that just entered discard.
import { expect, test } from "bun:test";
import { liloMakingAWish, mickeyMouseBraveLittleTailor } from "@tcg/lorcana-cards/cards/001";
import {
  hctorRiveraWorldwideSensation as hector,
  theTornCorner,
} from "@tcg/lorcana-cards/cards/014";
import { tornCornerScryRegression } from "@tcg/lorcana-cards/fixture-catalog/regressions/torn-corner-scry";
import { createRegressionTestEngine } from "./create-regression-test-engine.js";

test.each([true, false])(
  "Torn Corner can accept or decline free play after Big Hit (%s)",
  (accept: boolean) => {
    const game = createRegressionTestEngine(tornCornerScryRegression);
    try {
      expect(game.asPlayerOne().quest(hector)).toBeSuccessfulCommand();
      expect(
        game.asPlayerOne().resolvePendingByCard(hector, {
          destinations: [
            {
              zone: "discard",
              cards: [liloMakingAWish, theTornCorner, mickeyMouseBraveLittleTailor],
            },
          ],
        }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne().getCardZone(theTornCorner)).toBe("discard");
      expect(game.asPlayerOne().getBagCount()).toBe(1);
      expect(
        game.asPlayerOne().resolvePendingByCard(theTornCorner, { resolveOptional: accept }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerOne().getCardZone(theTornCorner)).toBe(accept ? "play" : "discard");
      expect(game.asPlayerOne().getBagCount()).toBe(0);
      expect(game.asPlayerOne().getPendingEffects()).toHaveLength(0);
      expect(game.asServer().getWinner()).toBeUndefined();
    } finally {
      game.dispose();
    }
  },
);
