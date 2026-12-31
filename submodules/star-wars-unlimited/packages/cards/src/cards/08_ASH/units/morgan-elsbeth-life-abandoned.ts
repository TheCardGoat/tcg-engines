// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuMorganElsbethLifeAbandoned = {
  title: "Morgan Elsbeth",
  subtitle: "Life Abandoned",
  cost: 6,
  hp: 6,
  power: 5,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nWhen Defeated: You may give a unit –2/–2 for this phase.",
  unique: true,
  id: "3100960073",
  rarity: "uncommon",
  aspects: ["vigilance", "villainy"],
  traits: ["force", "night"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 50,
  },
  setCodes: [
    {
      set: "ASH",
      number: 50,
    },
  ],
  internalName: "morgan-elsbeth#life-abandoned",
  cardType: "unit",
  canonicalId: "morgan-elsbeth#life-abandoned",
  slug: "morgan-elsbeth-life-abandoned",
  name: "Morgan Elsbeth",
  printings: [
    {
      id: "ASH_050",
      artId: "51932",
      setCode: "ASH",
      collectorNumber: "50",
      rarity: "uncommon",
      imageUrl: "https://cdn.starwarsunlimited.com//08010050_EN_Morgan_Elsbeth_eb84dccb6b.png",
    },
    {
      id: "2294923293",
      artId: "swu-db:2294923293",
      setCode: "ASH",
      collectorNumber: "552",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/552.png",
    },
    {
      id: "2646767046",
      artId: "swu-db:2646767046",
      setCode: "ASH",
      collectorNumber: "886",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/886.png",
    },
    {
      id: "4474182789",
      artId: "swu-db:4474182789",
      setCode: "ASH",
      collectorNumber: "839",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/839.png",
    },
    {
      id: "7533789640",
      artId: "swu-db:7533789640",
      setCode: "ASH",
      collectorNumber: "314",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/314.png",
    },
    {
      id: "8174923691",
      artId: "swu-db:8174923691",
      setCode: "ASH",
      collectorNumber: "792",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/792.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "When Defeated: You may give a unit –2/–2 for this phase.",
      trigger: { event: "defeated" },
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
              power: -2,
              hp: -2,
              duration: "phase",
            },
          ],
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuMorganElsbethLifeAbandoned;
