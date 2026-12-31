// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuMigsMayfeldHowAboutAToast = {
  title: "Migs Mayfeld",
  subtitle: "How About a Toast?",
  cost: 2,
  hp: 3,
  power: 2,
  text: "Support\nOn Attack: Deal 1 damage to the defending unit. If this unit is upgraded, deal 2 damage to the defending unit instead.",
  unique: true,
  id: "2696522642",
  rarity: "rare",
  aspects: ["aggression"],
  traits: ["fringe"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 168,
  },
  setCodes: [
    {
      set: "ASH",
      number: 168,
    },
  ],
  internalName: "migs-mayfeld#how-about-a-toast",
  cardType: "unit",
  canonicalId: "migs-mayfeld#how-about-a-toast",
  slug: "migs-mayfeld-how-about-a-toast",
  name: "Migs Mayfeld",
  printings: [
    {
      id: "ASH_168",
      artId: "52521",
      setCode: "ASH",
      collectorNumber: "168",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//08010168_EN_Migs_Mayfeld_376ebf5cab.png",
    },
    {
      id: "4609046080",
      artId: "swu-db:4609046080",
      setCode: "ASH",
      collectorNumber: "432",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/432.png",
    },
    {
      id: "5603551351",
      artId: "swu-db:5603551351",
      setCode: "ASH",
      collectorNumber: "670",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/670.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: Deal 1 damage to the defending unit. If this unit is upgraded, deal 2 damage to the defending unit instead.",
      trigger: { event: "attack" },
      effects: [
        {
          type: "conditional",
          condition: { type: "sourceIsUpgraded" },
          ifTrue: [
            {
              type: "damage",
              target: {
                type: "choice",
                id: "defender",
                zones: ["groundArena", "spaceArena"],
                cardTypes: ["unit", "token", "leader"],
              },
              amount: 2,
            },
          ],
          ifFalse: [
            {
              type: "damage",
              target: {
                type: "choice",
                id: "defender",
                zones: ["groundArena", "spaceArena"],
                cardTypes: ["unit", "token", "leader"],
              },
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuMigsMayfeldHowAboutAToast;
