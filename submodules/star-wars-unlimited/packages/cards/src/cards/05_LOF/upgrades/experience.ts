// Reviewed token modifiers under CR 3.7.5.
import type { SwuUpgradeCard } from "@tcg/star-wars-unlimited-types";

export const swuExperience = {
  title: "Experience",
  cost: 0,
  unique: false,
  upgradePower: 1,
  upgradeHp: 1,
  id: "0124168291",
  rarity: "common",
  traits: ["learned"],
  types: ["upgrade", "token"],
  setId: {
    set: "LOF",
  },
  internalName: "experience",
  cardType: "upgrade",
  canonicalId: "experience",
  slug: "experience",
  name: "Experience",
  printings: [
    {
      id: "0124168291",
      artId: "28349",
      setCode: "LOF",
      collectorNumber: "",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05010_T01_EN_Experience_fc1bc03ce4.png",
    },
    {
      id: "8572636596",
      artId: "28349",
      setCode: "LOF",
      collectorNumber: "",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//05020_T04_EN_Experience_dbae38030d.png",
    },
  ],
} satisfies SwuUpgradeCard;

export default swuExperience;
