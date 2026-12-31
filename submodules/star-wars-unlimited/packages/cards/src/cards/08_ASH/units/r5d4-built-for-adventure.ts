// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuR5d4BuiltForAdventure = {
  title: "R5-D4",
  subtitle: "Built for Adventure",
  cost: 3,
  hp: 4,
  power: 3,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: Defeat all upgrades on the defending unit.",
  unique: true,
  id: "3708951358",
  rarity: "uncommon",
  aspects: ["aggression", "heroism"],
  traits: ["droid"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 156,
  },
  setCodes: [
    {
      set: "ASH",
      number: 156,
    },
  ],
  internalName: "r5d4#built-for-adventure",
  cardType: "unit",
  canonicalId: "r5d4#built-for-adventure",
  slug: "r5d4-built-for-adventure",
  name: "R5-D4",
  printings: [
    {
      id: "ASH_156",
      artId: "52461",
      setCode: "ASH",
      collectorNumber: "156",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//08010156_EN_R5_D4_48e61afb89.png",
    },
    {
      id: "5315509891",
      artId: "swu-db:5315509891",
      setCode: "ASH",
      collectorNumber: "420",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/420.png",
    },
    {
      id: "9586426299",
      artId: "swu-db:9586426299",
      setCode: "ASH",
      collectorNumber: "658",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/658.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: Defeat all upgrades on the defending unit.",
      trigger: { event: "attack" },
      effects: [
        {
          type: "defeatUpgrades",
          target: {
            type: "choice",
            id: "defender",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
          },
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuR5d4BuiltForAdventure;
