import type { CharacterCard } from "@tcg/lorcana-types";
import { captainHookForcefulDuelistP1PromoI18n } from "./p1-007-captain-hook-forceful-duelist-promo.i18n";

import { challenger } from "../../../helpers/abilities/challenger";

export const captainHookForcefulDuelistP1Promo: CharacterCard = {
  id: "e2l",
  canonicalId: "ci_ZXl",
  slug: "lorcana-ci_ZXl",
  printings: [
    {
      id: "set1-p1-007-promo",
      artId: "ci_ZXl-promo",
      setCode: "set1",
      collectorNumber: "7",
      rarity: "promo",
      imageUrl: "",
    },
  ],
  reprints: ["set1-174", "set8-186"],
  cardType: "character",
  name: "Captain Hook",
  version: "Forceful Duelist",
  inkType: ["steel"],
  franchise: "Peter Pan",
  set: "001",
  cardNumber: 7,
  rarity: "special",
  specialRarity: "promo",
  cost: 1,
  strength: 1,
  willpower: 2,
  lore: 1,
  inkable: true,
  externalIds: {
    lorcast: "crd_269551f76e10446cbf947278bf155889",
    tcgPlayer: "631706",
  },
  text: "Challenger +2",
  classifications: ["Dreamborn", "Villain", "Pirate", "Captain"],
  abilities: [challenger(2)],
  i18n: captainHookForcefulDuelistP1PromoI18n,
};
