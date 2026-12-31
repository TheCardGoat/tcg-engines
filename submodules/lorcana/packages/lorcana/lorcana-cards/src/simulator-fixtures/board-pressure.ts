import type { LorcanaBoardFixture } from "./types";
import {
  maleficentSorceress,
  princePhillipDragonslayer,
  mulanImperialSoldier,
  magicBroomBucketBrigade,
  bePrepared,
  friendsOnTheOtherSide,
  hakunaMatata,
  aWholeNewWorld,
  youHaveForgottenMe,
  controlYourTemper,
  shieldOfVirtue,
  dinglehopper,
} from "../cards/001";
import { merlinGoat } from "../cards/002";
import {
  stitchRockStar,
  elsaGlovesOff,
  peterPansShadowNotSewnOn,
  motherKnowsBest,
} from "../cards/009";

export const boardPressureFixture = {
  id: "board-pressure",
  name: "Board Pressure",
  description: "Mid-game pressure state with larger play zones and discard piles.",
  playerOne: {
    deck: 29,
    discard: [friendsOnTheOtherSide, hakunaMatata, controlYourTemper],
    hand: [aWholeNewWorld, magicBroomBucketBrigade],
    inkwell: 6,
    lore: 11,
    play: [mulanImperialSoldier, merlinGoat, stitchRockStar, dinglehopper],
  },
  playerTwo: {
    deck: 27,
    discard: [youHaveForgottenMe, motherKnowsBest],
    hand: [motherKnowsBest, princePhillipDragonslayer, bePrepared, shieldOfVirtue],
    inkwell: 5,
    lore: 14,
    play: [maleficentSorceress, elsaGlovesOff, peterPansShadowNotSewnOn],
  },
  seed: "storybook-local-board-pressure",
} satisfies LorcanaBoardFixture;
