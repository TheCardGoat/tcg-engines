// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuEmperorsMessenger = {
  title: "Emperor's Messenger",
  cost: 1,
  hp: 3,
  power: 0,
  text: "Support (When you play this unit, you may attack with another unit. It gains this unit's other abilities for this attack.)\nOn Attack: Ready a resource.",
  unique: false,
  id: "6725068449",
  rarity: "common",
  aspects: ["cunning", "villainy"],
  traits: ["imperial", "droid"],
  arena: "ground",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 189,
  },
  setCodes: [
    {
      set: "ASH",
      number: 189,
    },
  ],
  internalName: "emperors-messenger",
  cardType: "unit",
  canonicalId: "emperors-messenger",
  slug: "emperors-messenger",
  name: "Emperor's Messenger",
  printings: [
    {
      id: "ASH_189",
      artId: "52626",
      setCode: "ASH",
      collectorNumber: "189",
      rarity: "common",
      imageUrl: "https://cdn.starwarsunlimited.com//08010189_EN_Emperor_s_Messenger_98084b1592.png",
    },
    {
      id: "2865035318",
      artId: "swu-db:2865035318",
      setCode: "ASH",
      collectorNumber: "453",
      rarity: "common",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/453.png",
    },
    {
      id: "9930683231",
      artId: "swu-db:9930683231",
      setCode: "ASH",
      collectorNumber: "691",
      rarity: "common",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/691.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: Ready a resource.",
      trigger: { event: "attack" },
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["resource"],
            exhausted: true,
            select: true,
            limit: 1,
          },
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuEmperorsMessenger;
