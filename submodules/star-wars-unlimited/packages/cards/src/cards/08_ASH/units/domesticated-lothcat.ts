// Reviewed Support timing and effects (CR 6.3, 7.5.20).
import type { SwuUnitCard } from "@tcg/star-wars-unlimited-types";

export const swuDomesticatedLothcat = {
  title: "Domesticated Loth-Cat",
  cost: 1,
  hp: 3,
  power: 1,
  text: "Enemy units lose Ambush and Support.",
  unique: false,
  id: "0637436414",
  rarity: "uncommon",
  aspects: ["vigilance"],
  traits: ["creature"],
  arena: "ground",
  types: ["unit"],
  setId: {
    set: "ASH",
    number: 68,
  },
  setCodes: [
    {
      set: "ASH",
      number: 68,
    },
  ],
  internalName: "domesticated-lothcat",
  cardType: "unit",
  canonicalId: "domesticated-lothcat",
  slug: "domesticated-lothcat",
  name: "Domesticated Loth-Cat",
  printings: [
    {
      id: "ASH_068",
      artId: "52022",
      setCode: "ASH",
      collectorNumber: "68",
      rarity: "uncommon",
      imageUrl:
        "https://cdn.starwarsunlimited.com//08010068_EN_Domesticated_Loth_Cat_4fd80f54a1.png",
    },
    {
      id: "0474942407",
      artId: "swu-db:0474942407",
      setCode: "ASH",
      collectorNumber: "332",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/332.png",
    },
    {
      id: "4273565758",
      artId: "swu-db:4273565758",
      setCode: "ASH",
      collectorNumber: "570",
      rarity: "uncommon",
      imageUrl: "https://cdn.swu-db.com/images/cards/ASH/570.png",
    },
  ],
  abilities: [
    {
      kind: "constant",
      text: "Enemy units lose Ambush and Support.",
      effects: [
        {
          type: "loseKeyword",
          keyword: "ambush",
          target: {
            type: "card",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
            controller: "opponent",
          },
        },
        {
          type: "loseKeyword",
          keyword: "support",
          target: {
            type: "card",
            zones: ["groundArena", "spaceArena"],
            cardTypes: ["unit", "token", "leader"],
            controller: "opponent",
          },
        },
      ],
    },
  ],
} satisfies SwuUnitCard;

export default swuDomesticatedLothcat;
