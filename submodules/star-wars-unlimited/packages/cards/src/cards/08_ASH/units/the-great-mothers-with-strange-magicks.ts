// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuTheGreatMothersWithStrangeMagicks = {
  title: "The Great Mothers",
  subtitle: "With Strange Magicks",
  cost: 7,
  hp: 7,
  power: 6,
  text: "Support\nWhen Attack Ends: If this unit dealt combat damage to 1 or more non-leader units, defeat those units.",
  unique: true,
  id: "5392982470",
  rarity: "rare",
  aspects: ["command", "villainy"],
  traits: ["force", "night"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 101,
  },
  setCodes: [
    {
      set: "ASH",
      number: 101,
    },
  ],
  internalName: "the-great-mothers#with-strange-magicks",
  cardType: "unit",
  canonicalId: "the-great-mothers#with-strange-magicks",
  slug: "the-great-mothers-with-strange-magicks",
  name: "The Great Mothers",
  printings: [
    {
      id: "ASH_101",
      artId: "52186",
      setCode: "ASH",
      collectorNumber: "101",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//08010101_EN_The_Great_Mothers_8bc7e06789.png",
    },
    {
      id: "3062722493",
      artId: "swu-db:3062722493",
      setCode: "ASH",
      collectorNumber: "603",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/603.png",
    },
    {
      id: "4092346241",
      artId: "swu-db:4092346241",
      setCode: "ASH",
      collectorNumber: "365",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/365.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "When Attack Ends: If this unit dealt combat damage to 1 or more non-leader units, defeat those units.",
      trigger: { event: "attackEnds" },
      conditions: [{ type: "damagedDefender" }],
      effects: [
        {
          type: "defeat",
          target: {
            type: "choice",
            id: "defender",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token"],
          },
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuTheGreatMothersWithStrangeMagicks;
