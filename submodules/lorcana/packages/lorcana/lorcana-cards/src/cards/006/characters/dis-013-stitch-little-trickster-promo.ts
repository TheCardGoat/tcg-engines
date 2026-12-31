import type { CharacterCard } from "@tcg/lorcana-types";
import { stitchLittleTricksterDISPromoI18n } from "./dis-013-stitch-little-trickster-promo.i18n";

export const stitchLittleTricksterDISPromo: CharacterCard = {
  id: "1iH",
  canonicalId: "ci_Yiv",
  slug: "lorcana-ci_Yiv",
  printings: [
    {
      id: "set6-dis-013-promo",
      artId: "ci_Yiv-promo",
      setCode: "set6",
      collectorNumber: "13",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set6-026"],
  cardType: "character",
  name: "Stitch",
  version: "Little Trickster",
  inkType: ["emerald"],
  franchise: "Lilo and Stitch",
  set: "006",
  cardNumber: 13,
  rarity: "special",
  specialRarity: "promo",
  cost: 2,
  strength: 1,
  willpower: 3,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_91292f4ca0684baf9ed9715bf7caa07a",
    tcgPlayer: "592007",
  },
  text: [
    {
      title: "NEED A HAND?",
      description: "1 {I} — This character gets +1 {S} this turn.",
    },
  ],
  classifications: ["Storyborn", "Hero", "Alien"],
  abilities: [
    {
      type: "activated",
      name: "NEED A HAND?",
      cost: {
        ink: 1,
      },
      effect: {
        duration: "this-turn",
        modifier: 1,
        stat: "strength",
        target: "SELF",
        type: "modify-stat",
      },
      id: "kka-1",
      text: "NEED A HAND? 1 {I} — This character gets +1 {S} this turn.",
    },
  ],
  i18n: stitchLittleTricksterDISPromoI18n,
};
