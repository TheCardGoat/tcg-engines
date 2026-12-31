import {
  heiheiBoatSnack,
  liloMakingAWish,
  mickeyMouseBraveLittleTailor,
} from "@tcg/lorcana-cards/cards/001";
import {
  hctorRiveraWorldwideSensation,
  riveraFamilyPhoto,
  theTornCorner,
} from "@tcg/lorcana-cards/cards/014";
import { createFixture } from "../fixture-factory.js";

export const tornCornerScryRegression = createFixture({
  id: "torn-corner-scry",
  name: "Torn Corner triggers after Héctor discards the top cards",
  description:
    "Quest with Héctor Rivera, choose no song from Big Hit, and put the three looked-at cards into discard. Mend the Photo must offer to play The Torn Corner for free while Rivera Family Photo remains in play.",
  seed: "torn-corner-scry-2026-10-19",
  skipPreGame: true,
  timeControl: { mode: "none" },
  playerOne: {
    play: [riveraFamilyPhoto, { card: hctorRiveraWorldwideSensation, isDrying: false }],
    // Bottom to top: keep one spare below the three-card look window.
    deck: [heiheiBoatSnack, mickeyMouseBraveLittleTailor, theTornCorner, liloMakingAWish],
  },
  playerTwo: { deck: [heiheiBoatSnack, heiheiBoatSnack] },
});
