// Reviewed token modifiers under CR 3.7.5.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";

export const swuExperience = {
  title: "Experience",
  cost: 0,
  unique: false,
  upgradePower: 1,
  upgradeHp: 1,
  id: "7624819671",
  rarity: "common",
  traits: ["learned"],
  types: ["upgrade", "token"],
  setId: {
    set: "LAW",
  },
  internalName: "experience",
  cardType: "upgrade",
  canonicalId: "experience",
  slug: "experience",
  name: "Experience",
  printings: [
    {
      id: "7624819671",
      artId: "47382",
      setCode: "LAW",
      collectorNumber: "",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//07010_T02_EN_Experience_ca20e43062.png",
    },
    {
      id: "6987681695",
      artId: "47382",
      setCode: "LAW",
      collectorNumber: "",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//07020_T05_EN_Experience_ce8fffb686.png",
    },
  ],
} satisfies SwuUpgradeCard;

export default swuExperience;
