// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuScionShuttleAtMorgansBidding = {
  title: "Scion Shuttle",
  subtitle: "At Morgan's Bidding",
  cost: 2,
  hp: 3,
  power: 1,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nWhile this unit is attacking, the defending unit gets –1/–1.",
  unique: true,
  id: "8573360332",
  rarity: "uncommon",
  aspects: ["vigilance", "villainy"],
  traits: ["imperial", "vehicle", "transport"],
  arena: "space",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 46,
  },
  setCodes: [
    {
      set: "ASH",
      number: 46,
    },
  ],
  internalName: "scion-shuttle#at-morgans-bidding",
  cardType: "unit",
  canonicalId: "scion-shuttle#at-morgans-bidding",
  slug: "scion-shuttle-at-morgans-bidding",
  name: "Scion Shuttle",
  printings: [
    {
      id: "ASH_046",
      artId: "51912",
      setCode: "ASH",
      collectorNumber: "46",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//08010046_EN_Scion_Shuttle_96c2b9a301.png",
    },
    {
      id: "2995822457",
      artId: "swu-db:2995822457",
      setCode: "ASH",
      collectorNumber: "310",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/310.png",
    },
    {
      id: "9862865975",
      artId: "swu-db:9862865975",
      setCode: "ASH",
      collectorNumber: "548",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/548.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "constant",
      text: "While this unit is attacking, the defending unit gets –1/–1.",
      conditions: [{ type: "sourceIsAttacking" }],
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
            combat: "defending",
          },
          power: -1,
          hp: -1,
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuScionShuttleAtMorgansBidding;
