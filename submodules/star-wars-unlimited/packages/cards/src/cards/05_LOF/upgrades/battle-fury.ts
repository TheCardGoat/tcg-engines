// Reviewed reprint. Keep the printed metadata and share the rules.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";
import edition from "../../09_IC27/upgrades/battle-fury.ts";

export const swuBattleFury = {
  title: "Battle Fury",
  cost: 2,
  text: "Attached unit gains: “On Attack: Discard a card from your hand.”",
  unique: false,
  upgradePower: 3,
  upgradeHp: 3,
  id: "4256802093",
  rarity: "uncommon",
  aspects: ["aggression", "villainy"],
  traits: ["innate"],
  types: ["upgrade"],
  setId: {
    set: "LOF",
    number: 139,
  },
  setCodes: [
    {
      set: "LOF",
      number: 139,
    },
  ],
  internalName: "battle-fury",
  cardType: "upgrade",
  canonicalId: "battle-fury",
  slug: "battle-fury",
  name: "Battle Fury",
  printings: [
    {
      id: "LOF_139",
      artId: "27719",
      setCode: "LOF",
      collectorNumber: "139",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05010139_EN_Battle_Fury_22e7163cdf.png",
    },
    {
      id: "6158069070",
      artId: "27719",
      setCode: "LOF",
      collectorNumber: "403",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05020403_EN_Battle_Fury_a809ea7e78.png",
    },
    {
      id: "3118628940",
      artId: "27719",
      setCode: "LOF",
      collectorNumber: "641",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05310641_EN_Battle_Fury_e4403d688f.png",
    },
    {
      id: "7596863826",
      artId: "27719",
      setCode: "LOF",
      collectorNumber: "879",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//05320879_EN_Battle_Fury_a8d977c6a5.png",
    },
  ],
  abilities: edition.abilities,
} satisfies SwuUpgradeCard;

export default swuBattleFury;
