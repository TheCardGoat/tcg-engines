import type { ActionCard } from "@tcg/lorcana-types";
import { beOurGuestCC2PromoI18n } from "./cc2-001-be-our-guest-promo.i18n";

export const beOurGuestCC2Promo: ActionCard = {
  id: "V5k",
  canonicalId: "ci_XYl",
  slug: "lorcana-ci_XYl",
  printings: [
    {
      id: "set9-cc2-001-promo",
      artId: "ci_XYl-promo",
      setCode: "set9",
      collectorNumber: "1",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set1-025", "set9-031"],
  cardType: "action",
  name: "Be Our Guest",
  inkType: ["amber"],
  franchise: "Beauty and the Beast",
  set: "009",
  cardNumber: 1,
  rarity: "special",
  specialRarity: "promo",
  cost: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_ecf737e88516492c9592efb0c0b6da85",
    tcgPlayer: "649978",
  },
  text: "Look at the top 4 cards of your deck. You may reveal a character card and put it into your hand. Put the rest on the bottom of your deck in any order.",
  actionSubtype: "song",
  abilities: [
    {
      type: "action",
      effect: {
        type: "scry",
        amount: 4,
        target: "CONTROLLER",
        destinations: [
          {
            zone: "hand",
            max: 1,
            reveal: true,
            filter: {
              type: "card-type",
              cardType: "character",
            },
          },
          {
            ordering: "player-choice",
            zone: "deck-bottom",
            remainder: true,
          },
        ],
      },
    },
  ],
  i18n: beOurGuestCC2PromoI18n,
};
