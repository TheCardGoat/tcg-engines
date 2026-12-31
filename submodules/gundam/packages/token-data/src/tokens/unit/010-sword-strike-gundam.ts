import type { UnitCard } from "@tcg/gundam-types";

export const tSwordStrikeGundam010: UnitCard = {
  cardNumber: "T-010",
  name: "Sword Strike Gundam",
  type: "unit",
  color: "white",
  traits: ["earth alliance"],
  canonicalId: "T-010",
  slug: "sword-strike-gundam/t-010",
  printings: [
    {
      id: "T-010",
      artId: "T-010",
      setCode: "T",
      collectorNumber: "T-010",
      cardNumber: "T-010",
      set: {
        code: "T",
        name: "Token Cards",
      },
      rarity: "common",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/t/T-010.webp",
    },
  ],
  level: 0,
  cost: 0,
  ap: 4,
  hp: 2,
  effect: "<Blocker> (Rest this Unit to change the attack target to it.)",
  effects: [],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "common",
};
