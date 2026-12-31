import type { CharacterCard } from "@tcg/lorcana-types";
import { rapunzelAppreciativeArtistDISPromoI18n } from "./dis-001-rapunzel-appreciative-artist-promo.i18n";

export const rapunzelAppreciativeArtistDISPromo: CharacterCard = {
  id: "VbY",
  canonicalId: "ci_Mbz",
  slug: "lorcana-ci_Mbz",
  printings: [
    {
      id: "set4-dis-001-promo",
      artId: "ci_Mbz-promo",
      setCode: "set4",
      collectorNumber: "1",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set4-153"],
  cardType: "character",
  name: "Rapunzel",
  version: "Appreciative Artist",
  inkType: ["sapphire"],
  franchise: "Tangled",
  set: "004",
  cardNumber: 1,
  rarity: "special",
  specialRarity: "promo",
  cost: 5,
  strength: 3,
  willpower: 5,
  lore: 3,
  inkable: true,
  externalIds: {
    lorcast: "crd_a057fe1c22c944a38de0a0784f7d4d5e",
    tcgPlayer: "668574",
  },
  text: [
    {
      title: "PERCEPTIVE PARTNER",
      description: "While you have a character named Pascal in play, this character gains Ward.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Princess"],
  abilities: [
    {
      condition: {
        type: "has-named-character",
        name: "Pascal",
        controller: "you",
      },
      effect: {
        keyword: "Ward",
        target: "SELF",
        type: "gain-keyword",
      },
      id: "1qj-1",
      name: "PERCEPTIVE PARTNER",
      text: "PERCEPTIVE PARTNER While you have a character named Pascal in play, this character gains Ward.",
      type: "static",
    },
  ],
  i18n: rapunzelAppreciativeArtistDISPromoI18n,
};
