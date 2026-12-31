import { jetsamUrsulasSpy } from "@tcg/lorcana-cards/cards/001";
import { dinnerBell } from "@tcg/lorcana-cards/cards/002";
import { violetParrLearningNewPowers } from "@tcg/lorcana-cards/cards/012";
import { createFixture } from "../fixture-factory.js";

export const dinnerBellDeferredChoiceRegression = createFixture({
  id: "dinner-bell-deferred-choice",
  name: "Dinner Bell draws for the character chosen after activation",
  description:
    "Activate Dinner Bell, then choose Jetsam with two damage. Draw two cards before banishing Jetsam; Violet remains in play.",
  skipPreGame: true,
  seed: "dinner-bell-deferred-choice-2026-10-19",
  playerOne: {
    play: [dinnerBell, { card: jetsamUrsulasSpy, damage: 2 }, violetParrLearningNewPowers],
    inkwell: 2,
    deck: 5,
  },
  playerTwo: { deck: 5 },
});
