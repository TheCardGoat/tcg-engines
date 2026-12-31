// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/units/atat-suppressor.ts";

export const swuAtatSuppressor = {
  title: "AT-AT Suppressor",
  cost: 8,
  hp: 8,
  power: 8,
  text: "When Played: Exhaust all ground units.",
  unique: false,
  id: "6663619377",
  rarity: "uncommon",
  aspects: ["villainy", "vigilance"],
  traits: ["imperial", "vehicle", "walker"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "SOR",
    number: 39,
  },
  setCodes: [
    {
      set: "SOR",
      number: 39,
    },
  ],
  internalName: "atat-suppressor",
  cardType: "unit",
  canonicalId: "atat-suppressor",
  slug: "atat-suppressor",
  name: "AT-AT Suppressor",
  printings: [
    {
      id: "SOR_039",
      artId: "929",
      setCode: "SOR",
      collectorNumber: "39",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com/SWH_01_039_ATAT_Supressor_04eec30907.png",
    },
    {
      id: "1628510348",
      artId: "929",
      setCode: "SOR",
      collectorNumber: "39",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0131039en_ATAT_Supressor_Foil_7190f7ed89.png",
    },
    {
      id: "4255739017",
      artId: "929",
      setCode: "SOR",
      collectorNumber: "305",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//SWH_01_305_ATAT_Supressor_HYP_01b687ef37.png",
    },
    {
      id: "7731383251",
      artId: "929",
      setCode: "SOR",
      collectorNumber: "305",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//0132305en_ATAT_Supressor_HYP_Foil_d2387bc5bf.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUnitCard;

export default swuAtatSuppressor;
