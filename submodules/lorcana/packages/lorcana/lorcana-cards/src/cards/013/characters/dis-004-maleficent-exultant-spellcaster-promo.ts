import type { CharacterCard } from "@tcg/lorcana-types";
import { maleficentExultantSpellcasterDISPromoI18n } from "./dis-004-maleficent-exultant-spellcaster-promo.i18n";

export const maleficentExultantSpellcasterDISPromo: CharacterCard = {
  id: "7wt",
  canonicalId: "ci_cU7",
  slug: "lorcana-ci_cU7",
  printings: [
    {
      id: "set13-dis-004-promo",
      artId: "ci_cU7-promo",
      setCode: "set13",
      collectorNumber: "4",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set13-039"],
  cardType: "character",
  name: "Maleficent",
  version: "Exultant Spellcaster",
  inkType: ["amethyst"],
  franchise: "Sleeping Beauty",
  set: "013",
  cardNumber: 4,
  rarity: "special",
  specialRarity: "promo",
  cost: 1,
  strength: 2,
  willpower: 2,
  lore: 1,
  inkable: true,
  vanilla: true,
  externalIds: {
    lorcast: "crd_136f0a550e5f4588bbd9fd5285e4cb83",
    tcgPlayer: "702677",
  },
  classifications: ["Storyborn", "Villain", "Sorcerer"],
  i18n: maleficentExultantSpellcasterDISPromoI18n,
};
