import type { CharacterCard } from "@tcg/lorcana-types";
import { svenLeapingReindeerIconicI18n } from "./243-sven-leaping-reindeer-iconic.i18n";

import { rush } from "../../../helpers/abilities/rush";
import { challenger } from "../../../helpers/abilities/challenger";
import { evasive } from "../../../helpers/abilities/evasive";

export const svenLeapingReindeerIconic: CharacterCard = {
  id: "vns",
  canonicalId: "ci_JOj",
  slug: "lorcana-ci_JOj",
  printings: [
    {
      id: "set11-243-iconic",
      artId: "ci_JOj-iconic",
      setCode: "set11",
      collectorNumber: "243",
      rarity: "iconic",
      imageUrl: "",
    },
  ],
  reprints: ["set11-060"],
  cardType: "character",
  name: "Sven",
  version: "Leaping Reindeer",
  inkType: ["amethyst"],
  franchise: "Frozen",
  set: "011",
  cardNumber: 243,
  rarity: "super_rare",
  specialRarity: "iconic",
  cost: 4,
  strength: 2,
  willpower: 3,
  lore: 1,
  inkable: false,
  externalIds: {
    lorcast: "crd_ad33da4d6a2e44569e0bb8f16810ba1a",
    tcgPlayer: "676195",
  },
  text: [
    {
      title: "Rush",
    },
    {
      title: "Challenger +3",
    },
    {
      title: "Evasive",
    },
  ],
  classifications: ["Dreamborn", "Ally"],
  abilities: [rush, challenger(3), evasive],
  i18n: svenLeapingReindeerIconicI18n,
};
