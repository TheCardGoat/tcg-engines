import type { CharacterCard } from "@tcg/lorcana-types";
import { elsaSnowQueenP1PromoI18n } from "./p1-003-elsa-snow-queen-promo.i18n";

export const elsaSnowQueenP1Promo: CharacterCard = {
  id: "Dfd",
  canonicalId: "ci_77P",
  slug: "lorcana-ci_77P",
  printings: [
    {
      id: "set1-p1-003-promo",
      artId: "ci_77P-promo",
      setCode: "set1",
      collectorNumber: "3",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set1-041", "set9-053"],
  cardType: "character",
  name: "Elsa",
  version: "Snow Queen",
  inkType: ["amethyst"],
  franchise: "Frozen",
  set: "001",
  cardNumber: 3,
  rarity: "special",
  specialRarity: "promo",
  cost: 3,
  strength: 2,
  willpower: 3,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_2b5958e1524648629b663fb210bb7f76",
    tcgPlayer: "647660",
  },
  text: [
    {
      title: "FREEZE",
      description: "{E} — Exert chosen opposing character.",
    },
  ],
  classifications: ["Dreamborn", "Hero", "Queen", "Sorcerer"],
  abilities: [
    {
      id: "b3D-1",
      name: "FREEZE",
      text: "FREEZE {E} — Exert chosen opposing character.",
      type: "activated",
      cost: {
        exert: true,
      },
      effect: {
        type: "exert",
        target: "CHOSEN_OPPOSING_CHARACTER",
      },
    },
  ],
  i18n: elsaSnowQueenP1PromoI18n,
};
