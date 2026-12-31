import { helgaSinclairRighthandWoman } from "@tcg/lorcana-cards/cards/003";
import { thebesTheBigOlive } from "@tcg/lorcana-cards/cards/004";
import { negaduckEvilDoppelganger } from "@tcg/lorcana-cards/cards/011";
import { createFixture } from "../fixture-factory.js";

export const thebesMutualBanishRegression = createFixture({
  id: "thebes-mutual-banish",
  name: "Thebes rewards a simultaneous challenge banishment",
  description:
    "Negaduck and Helga banish each other. Thebes still grants two lore for Negaduck's challenge while here.",
  skipPreGame: true,
  seed: "thebes-mutual-banish-2026-10-19",
  playerOne: {
    play: [
      thebesTheBigOlive,
      {
        card: negaduckEvilDoppelganger,
        atLocation: thebesTheBigOlive,
        isDrying: false,
      },
    ],
    deck: 10,
  },
  playerTwo: {
    play: [{ card: helgaSinclairRighthandWoman, exerted: true }],
    deck: 10,
  },
});
