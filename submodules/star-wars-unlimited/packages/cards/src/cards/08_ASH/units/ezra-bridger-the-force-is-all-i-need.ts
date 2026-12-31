// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuEzraBridgerTheForceIsAllINeed = {
  title: "Ezra Bridger",
  subtitle: "The Force is All I Need",
  cost: 6,
  hp: 6,
  power: 6,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: If this unit is upgraded, you may give a unit –3/–0 for this phase.",
  unique: true,
  id: "8765396756",
  rarity: "uncommon",
  aspects: ["cunning", "heroism"],
  traits: ["force", "jedi", "spectre"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 209,
  },
  setCodes: [
    {
      set: "ASH",
      number: 209,
    },
  ],
  internalName: "ezra-bridger#the-force-is-all-i-need",
  cardType: "unit",
  canonicalId: "ezra-bridger#the-force-is-all-i-need",
  slug: "ezra-bridger-the-force-is-all-i-need",
  name: "Ezra Bridger",
  printings: [
    {
      id: "ASH_209",
      artId: "52726",
      setCode: "ASH",
      collectorNumber: "209",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//08010209_EN_Ezra_Bridger_7aef797974.png",
    },
    {
      id: "0193678733",
      artId: "swu-db:0193678733",
      setCode: "ASH",
      collectorNumber: "906",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/906.png",
    },
    {
      id: "1232604853",
      artId: "swu-db:1232604853",
      setCode: "ASH",
      collectorNumber: "812",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/812.png",
    },
    {
      id: "3343749619",
      artId: "swu-db:3343749619",
      setCode: "ASH",
      collectorNumber: "711",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/711.png",
    },
    {
      id: "3890392811",
      artId: "swu-db:3890392811",
      setCode: "ASH",
      collectorNumber: "473",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/473.png",
    },
    {
      id: "8004143655",
      artId: "swu-db:8004143655",
      setCode: "ASH",
      collectorNumber: "859",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/859.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: If this unit is upgraded, you may give a unit –3/–0 for this phase.",
      trigger: { event: "attack" },
      conditions: [{ type: "sourceIsUpgraded" }],
      effects: [
        {
          type: "optional",
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                zones: ["groundArena", "spaceArena"],
                cardTypes: ["unit", "token", "leader"],
                select: true,
                limit: 1,
              },
              power: -3,
              hp: 0,
              duration: "phase",
            },
          ],
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuEzraBridgerTheForceIsAllINeed;
