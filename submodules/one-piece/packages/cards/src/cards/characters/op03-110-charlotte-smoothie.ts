import type { CharacterCard } from "@tcg/op-types";
import { op03CharlotteSmoothie110I18n } from "./op03-110-charlotte-smoothie.i18n.ts";

export const op03CharlotteSmoothie110: CharacterCard = {
  id: "OP03-110",
  canonicalId: "OP03-110",
  slug: "charlotte-smoothie/op03-110",
  name: "Charlotte Smoothie",
  printings: [
    {
      id: "OP03-110",
      artId: "OP03-110",
      setCode: "OP03",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-110.jpg",
    },
    {
      id: "OP03-110_p3",
      artId: "OP03-110_p3",
      setCode: "OP03",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-110_p3.jpg",
      label: "Charlotte Smoothie (Jolly Roger Foil)",
    },
    {
      id: "OP03-110_p4",
      artId: "OP03-110_p4",
      setCode: "OP03",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-110_p4.jpg",
    },
    {
      id: "OP03-110_p5",
      artId: "OP03-110_p5",
      setCode: "OP03",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-110_p5.jpg",
      label: "Charlotte Smoothie (Alternate Art)",
    },
    {
      id: "OP03-110_r2",
      artId: "OP03-110_r2",
      setCode: "OP03",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-110_r2.jpg",
      label: "Charlotte Smoothie (Reprint)",
    },
    {
      id: "OP03-110_r1",
      artId: "OP03-110_r1",
      setCode: "OP03",
      collectorNumber: "110",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-110_r1.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP03",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Big Mom Pirates"],
  attribute: "special",
  effect:
    "[When Attacking] You may add 1 card from the top or bottom of your Life cards to your hand: This Character gains +2000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "addLifeToHand",
            amount: 1,
            position: "choice",
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 2000,
            duration: "thisBattle",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op03CharlotteSmoothie110I18n,
};
