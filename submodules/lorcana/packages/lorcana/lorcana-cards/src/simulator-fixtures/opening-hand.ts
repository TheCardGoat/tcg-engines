import type { LorcanaBoardFixture } from "./types";
import { arielSingingMermaid, developYourBrain, motherKnowsBest } from "../cards/009";
import {
  rapunzelGiftedWithHealing,
  mickeyMouseBraveLittleTailor,
  tinkerBellPeterPansAlly,
  dinglehopper,
  hakunaMatata,
  mauiHeroToAll,
  bePrepared,
  befuddle,
  controlYourTemper,
  princePhillipDragonslayer,
  shieldOfVirtue,
} from "../cards/001";

export const openingHandFixture = {
  id: "opening-hand",
  name: "Opening Hand",
  description: "Opening hand state: each player has 7 cards in hand, no board cards in play.",
  playerOne: {
    deck: 53,
    discard: [],
    hand: [
      arielSingingMermaid,
      rapunzelGiftedWithHealing,
      mickeyMouseBraveLittleTailor,
      developYourBrain,
      tinkerBellPeterPansAlly,
      dinglehopper,
      hakunaMatata,
    ],
    inkwell: [],
    lore: 0,
    play: [],
  },
  playerTwo: {
    deck: 53,
    discard: [],
    hand: [
      mauiHeroToAll,
      bePrepared,
      befuddle,
      controlYourTemper,
      princePhillipDragonslayer,
      shieldOfVirtue,
      motherKnowsBest,
    ],
    inkwell: [],
    lore: 0,
    play: [],
  },
  seed: "storybook-local-opening-hand",
} satisfies LorcanaBoardFixture;
