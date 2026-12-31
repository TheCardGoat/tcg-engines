import type { CharacterCard } from "@tcg/op-types";
import { op03CharlotteCracker108I18n } from "./op03-108-charlotte-cracker.i18n.ts";

export const op03CharlotteCracker108: CharacterCard = {
  id: "OP03-108",
  canonicalId: "OP03-108",
  slug: "charlotte-cracker/op03-108",
  name: "Charlotte Cracker",
  printings: [
    {
      id: "OP03-108",
      artId: "OP03-108",
      setCode: "OP03",
      collectorNumber: "108",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-108.jpg",
    },
    {
      id: "OP03-108_p1",
      artId: "OP03-108_p1",
      setCode: "OP03",
      collectorNumber: "108",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-108_p1.jpg",
    },
    {
      id: "OP03-108_p3",
      artId: "OP03-108_p3",
      setCode: "OP03",
      collectorNumber: "108",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-108_p3.jpg",
      label: "Charlotte Cracker (Alternate Art)",
    },
    {
      id: "OP03-108_p7",
      artId: "OP03-108_p7",
      setCode: "OP03",
      collectorNumber: "108",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-108_p7.jpg",
    },
    {
      id: "OP03-108_r1",
      artId: "OP03-108_r1",
      setCode: "OP03",
      collectorNumber: "108",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-108_r1.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SR",
  setId: "OP03",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Big Mom Pirates"],
  attribute: "slash",

  effect:
    "[DON!! x1] If you have less Life cards than your opponent, this Character gains [Double Attack] and +1000 power. (This card deals 2 damage.) [Trigger] You may trash 1 card from your hand: Play this card.",
  effects: {
    effects: [
      {
        trigger: "trigger",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "playThisCard",
          },
        ],
        optional: true,
      },
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
          {
            condition: "lifeComparison",
            selfComparison: "lt",
          },
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            keyword: "doubleAttack",
            duration: "permanent",
          },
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
        ],
      },
    ],
  },
  i18n: op03CharlotteCracker108I18n,
};
