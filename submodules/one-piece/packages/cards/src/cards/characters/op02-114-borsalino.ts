import type { CharacterCard } from "@tcg/op-types";
import { op02Borsalino114I18n } from "./op02-114-borsalino.i18n.ts";

export const op02Borsalino114: CharacterCard = {
  id: "OP02-114",
  canonicalId: "OP02-114",
  slug: "borsalino/op02-114",
  name: "Borsalino",
  printings: [
    {
      id: "OP02-114",
      artId: "OP02-114",
      setCode: "OP02",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-114.jpg",
    },
    {
      id: "OP02-114_p1",
      artId: "OP02-114_p1",
      setCode: "OP02",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-114_p1.jpg",
    },
    {
      id: "OP02-114_p3",
      artId: "OP02-114_p3",
      setCode: "OP02",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-114_p3.jpg",
      label: "Borsalino (Alternate Art)",
    },
    {
      id: "OP02-114_r3",
      artId: "OP02-114_r3",
      setCode: "OP02",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-114_r3.jpg",
    },
    {
      id: "OP02-114_r1",
      artId: "OP02-114_r1",
      setCode: "OP02",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-114_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "SR",
  setId: "OP02",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Navy"],
  attribute: "special",

  effect:
    "[Opponent's Turn] This Character gains +1000 power and cannot be K.O.'d by effects. [Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)",
  effects: {
    keywords: ["blocker"],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "turn",
            value: "opponent",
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
            value: 1000,
            duration: "permanent",
          },
          {
            action: "cannotBeKod",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            duration: "permanent",
            restriction: "byEffect",
          },
        ],
      },
    ],
  },
  i18n: op02Borsalino114I18n,
};
