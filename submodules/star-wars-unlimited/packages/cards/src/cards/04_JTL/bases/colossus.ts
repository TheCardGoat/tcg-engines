// Authored opening rules. Printing metadata is maintained by tools/import-card-data.
import type { SwuBaseCard } from "@tcg/star-wars-unlimited-types";

export const swuColossus = {
  title: "Colossus",
  hp: 35,
  text: "Draw 1 less card in your starting hand.",
  unique: false,
  rules: "If you choose to mulligan your hand, you still draw 1 less card in your mulligan hand.\n",
  id: "1029978899",
  rarity: "rare",
  aspects: ["vigilance"],
  traits: ["castilon"],
  types: ["base"],
  setId: {
    set: "JTL",
    number: 21,
  },
  setCodes: [
    {
      set: "JTL",
      number: 21,
    },
  ],
  internalName: "colossus",
  cardType: "base",
  canonicalId: "colossus",
  slug: "colossus",
  name: "Colossus",
  printings: [
    {
      id: "JTL_021",
      artId: "19576",
      setCode: "JTL",
      collectorNumber: "21",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04010021_EN_Colossus_Base_a3bc86dbbf.png",
    },
    {
      id: "6237953342",
      artId: "19576",
      setCode: "JTL",
      collectorNumber: "283",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04020283_EN_Colossus_Base_228e3b72af.png",
    },
    {
      id: "0336046276",
      artId: "19576",
      setCode: "JTL",
      collectorNumber: "525",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04310525_EN_Colossus_Base_c86a07a448.png",
    },
    {
      id: "6350206735",
      artId: "19576",
      setCode: "JTL",
      collectorNumber: "761",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//04320761_EN_Colossus_Base_0f1cf84d6c.png",
    },
  ],
  abilities: [
    {
      kind: "constant",
      text: "Draw 1 less card in your starting hand.",
      effects: [{ type: "drawAdjustment", moment: "opening", amount: -1 }],
    },
  ],
} satisfies SwuBaseCard;

export default swuColossus;
