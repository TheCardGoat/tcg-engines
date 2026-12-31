// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuRukhFromTheShadows = {
  title: "Rukh",
  subtitle: "From the Shadows",
  cost: 3,
  hp: 5,
  power: 1,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nWhen Attack Ends: If the defending unit was defeated, you may give 3 Advantage tokens to a unit.",
  unique: true,
  id: "5334076199",
  rarity: "rare",
  aspects: ["command", "cunning", "villainy"],
  traits: ["imperial"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 36,
  },
  setCodes: [
    {
      set: "ASH",
      number: 36,
    },
  ],
  internalName: "rukh#from-the-shadows",
  cardType: "unit",
  canonicalId: "rukh#from-the-shadows",
  slug: "rukh-from-the-shadows",
  name: "Rukh",
  printings: [
    {
      id: "ASH_036",
      artId: "51862",
      setCode: "ASH",
      collectorNumber: "36",
      rarity: "rare",
      imageUrl: "https://cdn.starwarsunlimited.com//08010036_EN_Rukh_1b41c4aad7.png",
    },
    {
      id: "6592738745",
      artId: "swu-db:6592738745",
      setCode: "ASH",
      collectorNumber: "538",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/538.png",
    },
    {
      id: "8354010126",
      artId: "swu-db:8354010126",
      setCode: "ASH",
      collectorNumber: "300",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/300.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "When Attack Ends: If the defending unit was defeated, you may give 3 Advantage tokens to a unit.",
      trigger: { event: "attackEnds" },
      conditions: [{ type: "defenderDefeated" }],
      effects: [
        {
          type: "optional",
          effects: [
            {
              type: "createToken",
              token: "advantage",
              amount: 3,
              target: {
                type: "card",
                zones: ["groundArena", "spaceArena"],
                cardTypes: ["unit", "token", "leader"],
                select: true,
                limit: 1,
              },
            },
          ],
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuRukhFromTheShadows;
