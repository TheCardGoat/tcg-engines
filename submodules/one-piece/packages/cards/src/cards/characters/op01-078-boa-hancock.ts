import type { CharacterCard } from "@tcg/op-types";
import { op01BoaHancock078I18n } from "./op01-078-boa-hancock.i18n.ts";

export const op01BoaHancock078: CharacterCard = {
  id: "OP01-078",
  canonicalId: "OP01-078",
  slug: "boa-hancock/op01-078",
  name: "Boa Hancock",
  printings: [
    {
      id: "OP01-078",
      artId: "OP01-078",
      setCode: "OP01",
      collectorNumber: "078",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-078.jpg",
    },
    {
      id: "OP01-078_p1",
      artId: "OP01-078_p1",
      setCode: "OP01",
      collectorNumber: "078",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-078_p1.jpg",
    },
    {
      id: "OP01-078_p2",
      artId: "OP01-078_p2",
      setCode: "OP01",
      collectorNumber: "078",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-078_p2.jpg",
    },
    {
      id: "OP01-078_p4",
      artId: "OP01-078_p4",
      setCode: "OP01",
      collectorNumber: "078",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-078_p4.jpg",
      label: "Boa Hancock (OP01-078) (Alternate Art)",
    },
    {
      id: "OP01-078_r3",
      artId: "OP01-078_r3",
      setCode: "OP01",
      collectorNumber: "078",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-078_r3.jpg",
    },
    {
      id: "OP01-078_r1",
      artId: "OP01-078_r1",
      setCode: "OP01",
      collectorNumber: "078",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-078_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "SR",
  setId: "OP01",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Kuja Pirates"],
  attribute: "special",

  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.) [DON!! x1] [When Attacking]/[On Block] Draw 1 card if you have 5 or less cards in your hand.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
            condition: {
              condition: "handCount",
              player: "self",
              comparison: "lte",
              value: 5,
            },
          },
        ],
      },
      {
        trigger: "onBlock",
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
            condition: {
              condition: "handCount",
              player: "self",
              comparison: "lte",
              value: 5,
            },
          },
        ],
      },
    ],
  },
  i18n: op01BoaHancock078I18n,
};
