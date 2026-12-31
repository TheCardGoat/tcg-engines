import type { CharacterCard } from "@tcg/lorcana-types";
import { mrsPottsEnchantedTeapotCC2PromoI18n } from "./cc2-002-mrs-potts-enchanted-teapot-promo.i18n";

export const mrsPottsEnchantedTeapotCC2Promo: CharacterCard = {
  id: "CDp",
  canonicalId: "ci_R9W",
  slug: "lorcana-ci_R9W",
  printings: [
    {
      id: "set4-cc2-002-promo",
      artId: "ci_R9W-promo",
      setCode: "set4",
      collectorNumber: "2",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set4-052"],
  cardType: "character",
  name: "Mrs. Potts",
  version: "Enchanted Teapot",
  inkType: ["amethyst"],
  franchise: "Beauty and the Beast",
  set: "004",
  cardNumber: 2,
  rarity: "special",
  specialRarity: "promo",
  cost: 4,
  strength: 3,
  willpower: 4,
  lore: 2,
  inkable: true,
  externalIds: {
    lorcast: "crd_26639bb10e744e3ca745b81492084497",
    tcgPlayer: "549620",
  },
  text: [
    {
      title: "IT'LL TURN OUT ALL RIGHT",
      description:
        "When you play this character, if you have a character named Lumiere or Cogsworth in play, you may draw a card.",
    },
  ],
  classifications: ["Storyborn", "Ally"],
  abilities: [
    {
      condition: {
        type: "or",
        conditions: [
          {
            type: "has-named-character",
            controller: "you",
            name: "Lumiere",
          },
          {
            type: "has-named-character",
            controller: "you",
            name: "Cogsworth",
          },
        ],
      },
      effect: {
        effect: {
          amount: 1,
          target: "CONTROLLER",
          type: "draw",
        },
        type: "optional",
      },
      id: "1mj-1",
      name: "IT'LL TURN OUT ALL RIGHT",
      text: "IT'LL TURN OUT ALL RIGHT When you play this character, if you have a character named Lumiere or Cogsworth in play, you may draw a card.",
      trigger: {
        event: "play",
        on: "SELF",
        timing: "when",
      },
      type: "triggered",
    },
  ],
  i18n: mrsPottsEnchantedTeapotCC2PromoI18n,
};
