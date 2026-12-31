import { aladdinGenieMischievousPals } from "@tcg/lorcana-cards/cards/013";
import { eilonwyPrincessOfLlyr, cheshireCatInexplicable } from "@tcg/lorcana-cards/cards/010";
import { minnieMouseSweetheartPrincess } from "@tcg/lorcana-cards/cards/009";
import { createFixture } from "../fixture-factory.js";

export const aladdinGenieZeroSelectionRegression = createFixture({
  id: "aladdin-genie-zero-selection",
  name: "Aladdin & Genie - Zero-card selection",
  description:
    "Play Aladdin & Genie, select and deselect hand cards, then accept zero cards to draw one. Declining the effect must draw nothing.",
  skipPreGame: true,
  seed: "aladdin-genie-zero-selection",
  playerOne: {
    hand: [aladdinGenieMischievousPals, eilonwyPrincessOfLlyr, cheshireCatInexplicable],
    inkwell: 5,
    play: [],
    deck: [minnieMouseSweetheartPrincess],
  },
  playerTwo: { hand: [], play: [], deck: 10 },
});
