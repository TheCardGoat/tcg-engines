import type { UnitCard } from "@tcg/gundam-types";

export const tHyGogg013: UnitCard = {
  cardNumber: "T-013",
  name: "Hy-Gogg",
  type: "unit",
  // Bandai erratum for T-013. https://www.gundam-gcg.com/en/news/01_204.html
  traits: ["cyclops team"],
  canonicalId: "T-013",
  slug: "hy-gogg/t-013",
  printings: [
    {
      id: "T-013",
      artId: "T-013",
      setCode: "GD03",
      collectorNumber: "T-013",
      cardNumber: "T-013",
      set: { code: "GD03", name: "Steel Requiem[GD03]", packageId: "616103" },
      rarity: "common",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/t/T-013.webp",
    },
  ],
  imageUrl: "https://cdn.tcg.online/public/gundam/cards/t/T-013.webp",
  level: 0,
  cost: 0,
  ap: 2,
  hp: 1,
  effect: "-",
  effects: [],
  keywordEffects: [],
  rarity: "common",
};
