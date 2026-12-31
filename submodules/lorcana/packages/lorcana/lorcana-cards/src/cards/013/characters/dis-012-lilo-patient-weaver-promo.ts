import type { CharacterCard } from "@tcg/lorcana-types";
import { liloPatientWeaverDISPromoI18n } from "./dis-012-lilo-patient-weaver-promo.i18n";

import { support } from "../../../helpers/abilities/support";

export const liloPatientWeaverDISPromo: CharacterCard = {
  id: "rY8",
  canonicalId: "ci_ZT4",
  slug: "lorcana-ci_ZT4",
  printings: [
    {
      id: "set13-dis-012-promo",
      artId: "ci_ZT4-promo",
      setCode: "set13",
      collectorNumber: "12",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set13-010"],
  cardType: "character",
  name: "Lilo",
  version: "Patient Weaver",
  inkType: ["amber"],
  franchise: "Lilo and Stitch",
  set: "013",
  cardNumber: 12,
  rarity: "special",
  specialRarity: "promo",
  cost: 2,
  strength: 2,
  willpower: 3,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_a337559c9b1a44f6bc982ffe62f56fcb",
    tcgPlayer: "704546",
  },
  text: "Support",
  classifications: ["Storyborn", "Hero"],
  abilities: [support],
  i18n: liloPatientWeaverDISPromoI18n,
};
