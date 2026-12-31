// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/upgrades/frozen-in-carbonite.ts";

export const swuFrozenInCarbonite = {
  title: "Frozen in Carbonite",
  cost: 3,
  text: "Attach to a non-leader unit.\nAttached unit can't ready.\nWhen Played: Exhaust attached unit.",
  unique: false,
  upgradePower: 0,
  upgradeHp: 0,
  id: "7718080954",
  rarity: "uncommon",
  aspects: ["villainy", "cunning"],
  traits: ["condition"],
  types: ["upgrade"],
  setId: {
    set: "SHD",
    number: 193,
  },
  setCodes: [
    {
      set: "SHD",
      number: 193,
    },
  ],
  internalName: "frozen-in-carbonite",
  cardType: "upgrade",
  canonicalId: "frozen-in-carbonite",
  slug: "frozen-in-carbonite",
  name: "Frozen in Carbonite",
  printings: [
    {
      id: "SHD_193",
      artId: "6266",
      setCode: "SHD",
      collectorNumber: "193",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0201193_EN_Frozen_in_Carbonite_1a32291fed.png",
    },
    {
      id: "8671818545",
      artId: "6266",
      setCode: "SHD",
      collectorNumber: "193",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0231193_EN_Frozen_in_Carbonite_17d3c2ad8b.png",
    },
    {
      id: "0356467458",
      artId: "6266",
      setCode: "SHD",
      collectorNumber: "462",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0202462_EN_Frozen_in_Carbonite_3c6872963c.png",
    },
    {
      id: "3288628677",
      artId: "6266",
      setCode: "SHD",
      collectorNumber: "462",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//0232462_EN_Frozen_in_Carbonite_640e5f72c0.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUpgradeCard;

export default swuFrozenInCarbonite;
