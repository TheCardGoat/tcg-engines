import type { LorcanaBoardFixture } from "./types";
import {
  friendsOnTheOtherSide,
  hakunaMatata,
  controlYourTemper,
  bePrepared,
  aWholeNewWorld,
  stitchAbomination,
  mickeyMouseWaywardSorcerer,
  elsaQueenRegent,
  mulanImperialSoldier,
  dinglehopper,
  rapunzelGiftedWithHealing,
  hadesKingOfOlympus,
  maleficentBidingHerTime,
  arielOnHumanLegs,
  maleficentSorceress,
  mauiDemigod,
  shieldOfVirtue,
  youHaveForgottenMe,
  befuddle,
} from "../cards/001";
import { merlinGoat } from "../cards/002";
import {
  stitchRockStar,
  elsaGlovesOff,
  peterPansShadowNotSewnOn,
  smash,
  motherKnowsBest,
} from "../cards/009";

export const lateGameFixture = {
  id: "late-game",
  name: "Late Game",
  description:
    "Late game state with nearly full boards and high lore counts approaching win condition.",
  playerOne: {
    deck: 15,
    discard: [friendsOnTheOtherSide, hakunaMatata, controlYourTemper, bePrepared, aWholeNewWorld],
    hand: [stitchAbomination, mickeyMouseWaywardSorcerer, elsaQueenRegent],
    inkwell: 8,
    lore: 17,
    play: [
      mulanImperialSoldier,
      merlinGoat,
      stitchRockStar,
      dinglehopper,
      rapunzelGiftedWithHealing,
      hadesKingOfOlympus,
    ],
  },
  playerTwo: {
    deck: 12,
    discard: [youHaveForgottenMe, motherKnowsBest, befuddle],
    hand: [maleficentBidingHerTime, arielOnHumanLegs, smash],
    inkwell: 9,
    lore: 19,
    play: [
      { card: maleficentSorceress, exerted: true },
      elsaGlovesOff,
      peterPansShadowNotSewnOn,
      mauiDemigod,
      shieldOfVirtue,
    ],
  },
  seed: "storybook-local-late-game",
} satisfies LorcanaBoardFixture;
