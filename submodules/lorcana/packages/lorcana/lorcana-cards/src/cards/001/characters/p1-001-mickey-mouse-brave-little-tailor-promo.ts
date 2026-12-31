import type { CharacterCard } from "@tcg/lorcana-types";
import { mickeyMouseBraveLittleTailorP1PromoI18n } from "./p1-001-mickey-mouse-brave-little-tailor-promo.i18n";

import { evasive } from "../../../helpers/abilities/evasive";

export const mickeyMouseBraveLittleTailorP1Promo: CharacterCard = {
  id: "NFl",
  canonicalId: "ci_vrS",
  slug: "lorcana-ci_vrS",
  printings: [
    {
      id: "set1-p1-001-promo",
      artId: "ci_vrS-promo",
      setCode: "set1",
      collectorNumber: "1",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set1-d23-001", "set1-115"],
  cardType: "character",
  name: "Mickey Mouse",
  version: "Brave Little Tailor",
  inkType: ["ruby"],
  set: "001",
  cardNumber: 1,
  rarity: "special",
  specialRarity: "promo",
  cost: 8,
  strength: 5,
  willpower: 5,
  lore: 4,
  inkable: true,
  externalIds: {
    lorcast: "crd_a0a1e1bb99794f04991929ced6001ae8",
    tcgPlayer: "559532",
  },
  text: "Evasive",
  classifications: ["Dreamborn", "Hero"],
  abilities: [evasive],
  i18n: mickeyMouseBraveLittleTailorP1PromoI18n,
};
