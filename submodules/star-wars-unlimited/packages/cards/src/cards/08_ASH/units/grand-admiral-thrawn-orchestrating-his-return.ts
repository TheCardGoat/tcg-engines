// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuGrandAdmiralThrawnOrchestratingHisReturn = {
  title: "Grand Admiral Thrawn",
  subtitle: "Orchestrating His Return",
  cost: 7,
  hp: 7,
  power: 5,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nWhen Attack Ends: If the defending unit was defeated, ready this unit.",
  unique: true,
  id: "3881321989",
  rarity: "rare",
  aspects: ["command", "aggression", "villainy"],
  traits: ["imperial", "official"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 33,
  },
  setCodes: [
    {
      set: "ASH",
      number: 33,
    },
  ],
  internalName: "grand-admiral-thrawn#orchestrating-his-return",
  cardType: "unit",
  canonicalId: "grand-admiral-thrawn#orchestrating-his-return",
  slug: "grand-admiral-thrawn-orchestrating-his-return",
  name: "Grand Admiral Thrawn",
  printings: [
    {
      id: "ASH_033",
      artId: "51847",
      setCode: "ASH",
      collectorNumber: "33",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//08010033_EN_Grand_Admiral_Thrawn_3d065c83d4.png",
    },
    {
      id: "4605465918",
      artId: "swu-db:4605465918",
      setCode: "ASH",
      collectorNumber: "835",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/835.png",
    },
    {
      id: "5987872176",
      artId: "swu-db:5987872176",
      setCode: "ASH",
      collectorNumber: "788",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/788.png",
    },
    {
      id: "6702123035",
      artId: "swu-db:6702123035",
      setCode: "ASH",
      collectorNumber: "535",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/535.png",
    },
    {
      id: "8436789246",
      artId: "swu-db:8436789246",
      setCode: "ASH",
      collectorNumber: "882",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/882.png",
    },
    {
      id: "8626403904",
      artId: "swu-db:8626403904",
      setCode: "ASH",
      collectorNumber: "297",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/297.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "When Attack Ends: If the defending unit was defeated, ready this unit.",
      trigger: { event: "attackEnds" },
      conditions: [{ type: "defenderDefeated" }],
      effects: [
        {
          type: "ready",
          target: { type: "choice", id: "attacker", zones: ["groundArena", "spaceArena"] },
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuGrandAdmiralThrawnOrchestratingHisReturn;
