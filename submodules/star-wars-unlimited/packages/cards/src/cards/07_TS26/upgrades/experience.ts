// Reviewed token modifiers under CR 3.7.5.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";

export const swuExperience = {
  title: "Experience",
  cost: 0,
  unique: false,
  upgradePower: 1,
  upgradeHp: 1,
  id: "5904064998",
  rarity: "common",
  traits: ["learned"],
  types: ["upgrade", "token"],
  setId: {
    set: "TS26",
  },
  internalName: "experience",
  cardType: "upgrade",
  canonicalId: "experience",
  slug: "experience",
  name: "Experience",
  printings: [
    {
      id: "5904064998",
      artId: "51287",
      setCode: "TS26",
      collectorNumber: "",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//TS_260100_T3_EN_Experience_d581af74c5.png",
    },
  ],
} satisfies SwuUpgradeCard;

export default swuExperience;
