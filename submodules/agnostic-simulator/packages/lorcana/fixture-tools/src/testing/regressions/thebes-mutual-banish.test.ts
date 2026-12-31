import { expect, test } from "bun:test";
import { PLAYER_ONE } from "@tcg/lorcana-engine/testing";
import { helgaSinclairRighthandWoman } from "@tcg/lorcana-cards/cards/003";
import { thebesTheBigOlive } from "@tcg/lorcana-cards/cards/004";
import { negaduckEvilDoppelganger } from "@tcg/lorcana-cards/cards/011";
import { createRegressionTestEngine } from "./create-regression-test-engine.js";
import { thebesMutualBanishRegression } from "@tcg/lorcana-cards/fixture-catalog/regressions/thebes-mutual-banish";

// CR 1.8.1.4, 4.6.6.2–4.6.6.3, 6.2.1–6.2.3; Thebes's printed own-turn condition.
test("Thebes gains two lore when its visiting Negaduck is banished in the same challenge", () => {
  const game = createRegressionTestEngine(thebesMutualBanishRegression);
  try {
    expect(
      game.asPlayerOne().challenge(negaduckEvilDoppelganger, helgaSinclairRighthandWoman),
    ).toBeSuccessfulCommand();
    expect(game.asPlayerOne().getCardZone(negaduckEvilDoppelganger)).toBe("discard");
    expect(game.asPlayerTwo().getCardZone(helgaSinclairRighthandWoman)).toBe("discard");
    expect(game.getLore(PLAYER_ONE)).toBe(2);
    expect(game.asPlayerOne().getCardZone(thebesTheBigOlive)).toBe("play");
    expect(game.asPlayerOne().passTurn()).toBeSuccessfulCommand();
  } finally {
    game.dispose();
  }
});

test("Thebes does not reward its visitor for a banishment during the opponent's turn", () => {
  const game = createRegressionTestEngine(thebesMutualBanishRegression);
  try {
    expect(game.asPlayerOne().quest(negaduckEvilDoppelganger)).toBeSuccessfulCommand();
    expect(game.asPlayerOne().passTurn()).toBeSuccessfulCommand();
    expect(
      game.asPlayerTwo().challenge(helgaSinclairRighthandWoman, negaduckEvilDoppelganger),
    ).toBeSuccessfulCommand();
    expect(game.asPlayerOne().getCardZone(negaduckEvilDoppelganger)).toBe("discard");
    expect(game.asPlayerTwo().getCardZone(helgaSinclairRighthandWoman)).toBe("discard");
    expect(game.getLore(PLAYER_ONE)).toBe(1);
    expect(game.asPlayerOne().getBagCount()).toBe(0);
  } finally {
    game.dispose();
  }
});
