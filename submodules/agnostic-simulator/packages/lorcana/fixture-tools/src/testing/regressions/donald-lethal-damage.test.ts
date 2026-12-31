// CR 6.2.3, 6.7.6 and 5.1.1.7: retain the stack's last-known information
// when lethal effect damage banishes its top character and moves its cards.
import { expect, test } from "bun:test";
import { PLAYER_TWO } from "@tcg/lorcana-engine/testing";
import {
  donaldDuckFredHoneywell as donald,
  jiminyCricketGhostOfChristmasPast as jiminy,
} from "@tcg/lorcana-cards/cards/011";
import { darkwingDuckShadowySuperhero as darkwing } from "@tcg/lorcana-cards/cards/013";
import { donaldLethalDamageRegression } from "@tcg/lorcana-cards/fixture-catalog/regressions/donald-lethal-damage";
import { createRegressionTestEngine } from "./create-regression-test-engine.js";

test.each([true, false])(
  "Donald can accept or decline two cards after Darkwing banishes Jiminy (%s)",
  (accept: boolean) => {
    const game = createRegressionTestEngine(donaldLethalDamageRegression);
    try {
      expect(game.getCardsUnder(jiminy)).toHaveLength(2);
      expect(game.asPlayerOne().playCard(darkwing)).toBeSuccessfulCommand();
      expect(
        game
          .asPlayerOne()
          .resolvePendingByCard(darkwing, { resolveOptional: true, targets: [jiminy] }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerTwo().getCardZone(jiminy)).toBe("discard");
      expect(game.getCardsUnder(jiminy)).toHaveLength(0);
      expect(game.asPlayerTwo().getBagCount()).toBe(1);
      expect(
        game.asPlayerTwo().resolvePendingByCard(donald, { resolveOptional: accept }),
      ).toBeSuccessfulCommand();
      expect(game.asPlayerTwo().getCardsInZone("hand", PLAYER_TWO).count).toBe(accept ? 2 : 0);
      expect(game.asPlayerTwo().getBagCount()).toBe(0);
      expect(game.asServer().getWinner()).toBeUndefined();
    } finally {
      game.dispose();
    }
  },
);
