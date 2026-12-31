import type { UnitCard } from "@tcg/gundam-types";

export const tLauncherStrikeGundam009: UnitCard = {
  cardNumber: "T-009",
  name: "Launcher Strike Gundam",
  type: "unit",
  traits: ["earth alliance"],
  canonicalId: "T-009",
  slug: "launcher-strike-gundam/t-009",
  printings: [
    {
      id: "T-009",
      artId: "T-009",
      setCode: "T",
      collectorNumber: "T-009",
      cardNumber: "T-009",
      set: {
        code: "T",
        name: "Token Cards",
      },
      rarity: "common",
      finish: "standard",
      imageUrl: "https://cdn.tcg.online/public/gundam/cards/t/T-009.webp",
    },
  ],
  level: 0,
  cost: 0,
  ap: 2,
  hp: 4,
  effect: "<Blocker> (Rest this Unit to change the attack target to it.)",
  effects: [],
  keywordEffects: [{ keyword: "Blocker" }],
  rarity: "common",
};
