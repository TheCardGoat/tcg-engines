// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuMandosN1StarfighterFasterThanAFathier = {
  title: "Mando's N-1 Starfighter",
  subtitle: "Faster than a Fathier",
  cost: 2,
  hp: 3,
  power: 1,
  text: "Support\nOn Attack: You may exhaust a friendly (non-upgrade) leader. If you do, this unit gets +2/+0 for this attack.",
  unique: true,
  id: "8053076603",
  rarity: "rare",
  aspects: ["cunning", "heroism"],
  traits: ["mandalorian", "vehicle", "fighter"],
  arena: "space",
  keywords: ["support"],
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 203,
  },
  setCodes: [
    {
      set: "ASH",
      number: 203,
    },
  ],
  internalName: "mandos-n1-starfighter#faster-than-a-fathier",
  cardType: "unit",
  canonicalId: "mandos-n1-starfighter#faster-than-a-fathier",
  slug: "mandos-n1-starfighter-faster-than-a-fathier",
  name: "Mando's N-1 Starfighter",
  printings: [
    {
      id: "ASH_203",
      artId: "52696",
      setCode: "ASH",
      collectorNumber: "203",
      rarity: "rare",
      imageUrl:
        "https://cdn.starwarsunlimited.com//08010203_EN_Mando_s_N_1_Starfighter_031e279d6b.png",
    },
    {
      id: "0739125708",
      artId: "swu-db:0739125708",
      setCode: "ASH",
      collectorNumber: "705",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/705.png",
    },
    {
      id: "1409368253",
      artId: "swu-db:1409368253",
      setCode: "ASH",
      collectorNumber: "904",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/904.png",
    },
    {
      id: "2675726716",
      artId: "swu-db:2675726716",
      setCode: "ASH",
      collectorNumber: "857",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/857.png",
    },
    {
      id: "3437577388",
      artId: "swu-db:3437577388",
      setCode: "ASH",
      collectorNumber: "810",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/810.png",
    },
    {
      id: "3584020217",
      artId: "swu-db:3584020217",
      setCode: "ASH",
      collectorNumber: "467",
      rarity: "rare",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/467.png",
    },
  ],
  abilities: [
    { kind: "keyword", keyword: "support", text: "Support" },
    {
      kind: "triggered",
      text: "On Attack: You may exhaust a friendly (non-upgrade) leader. If you do, this unit gets +2/+0 for this attack.",
      trigger: { event: "attack" },
      conditions: [
        {
          type: "hasTarget",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["leader", "groundArena", "spaceArena"],
            cardTypes: ["leader"],
            unattached: true,
            exhausted: false,
            limit: 1,
          },
        },
      ],
      effects: [
        {
          type: "optional",
          effects: [
            {
              type: "exhaust",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["leader", "groundArena", "spaceArena"],
                cardTypes: ["leader"],
                unattached: true,
                exhausted: false,
                limit: 1,
              },
            },
            { type: "modifyStats", target: { type: "self" }, power: 2, hp: 0, duration: "attack" },
          ],
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuMandosN1StarfighterFasterThanAFathier;
