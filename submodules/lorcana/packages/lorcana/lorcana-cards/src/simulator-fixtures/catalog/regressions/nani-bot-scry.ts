import {
  liloMakingAWish,
  heiheiBoatSnack,
  mickeyMouseBraveLittleTailor,
} from "@tcg/lorcana-cards/cards/001";
import { naniStageManager } from "@tcg/lorcana-cards/cards/011";
import { createFixture } from "../fixture-factory.js";

export const naniBotScryRegression = createFixture({
  id: "nani-bot-scry",
  name: "Nani bot scry keeps the game running",
  description:
    "End Player One's turn, then step the bot until it plays Nani. Step again to resolve THAT'S YOUR CUE: Lilo goes to the bot's hand, the rest go to the bottom, and the bot must not concede. The deck is longer than the four-card look window.",
  seed: "nani-bot-scry-2026-10-19",
  skipPreGame: true,
  timeControl: { mode: "none" },
  playerOne: { deck: [heiheiBoatSnack, heiheiBoatSnack, heiheiBoatSnack] },
  playerTwo: {
    hand: [naniStageManager],
    inkwell: 3,
    // Fixture decks are bottom to top. The final Mickey is drawn at turn start;
    // only Lilo is eligible among the four cards Nani then looks at.
    deck: [
      heiheiBoatSnack,
      heiheiBoatSnack,
      heiheiBoatSnack,
      heiheiBoatSnack,
      mickeyMouseBraveLittleTailor,
      mickeyMouseBraveLittleTailor,
      mickeyMouseBraveLittleTailor,
      mickeyMouseBraveLittleTailor,
      liloMakingAWish,
      mickeyMouseBraveLittleTailor,
    ],
  },
});
