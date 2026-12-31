import type { UnitCard } from "@tcg/gundam-types";

export const tAileStrikeGundam008: UnitCard = {
  cardNumber: "T-008",
  name: "Aile Strike Gundam",
  type: "unit",
  traits: ["earth alliance"],
  canonicalId: "T-008",
  slug: "aile-strike-gundam/t-008",
  printings: [
    {
      id: "T-008",
      artId: "T-008",
      setCode: "T",
      collectorNumber: "T-008",
      cardNumber: "T-008",
      set: {
        code: "T",
        name: "Token Cards",
      },
      rarity: "common",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/t/T-008.webp",
    },
  ],
  level: 0,
  cost: 0,
  ap: 3,
  hp: 3,
  effect: "<Blocker> (Rest this Unit to change the attack target to it.)",
  effects: [],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "common",
};
