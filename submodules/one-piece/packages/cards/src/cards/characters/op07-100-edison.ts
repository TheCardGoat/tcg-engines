import type { CharacterCard } from "@tcg/op-types";
import { op07Edison100I18n } from "./op07-100-edison.i18n.ts";

export const op07Edison100: CharacterCard = {
  id: "OP07-100",
  canonicalId: "OP07-100",
  slug: "edison/op07-100",
  name: "Edison",
  printings: [
    {
      id: "OP07-100",
      artId: "OP07-100",
      setCode: "OP07",
      collectorNumber: "100",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-100.jpg",
    },
    {
      id: "OP07-100_p1",
      artId: "OP07-100_p1",
      setCode: "OP07",
      collectorNumber: "100",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-100_p1.png",
    },
    {
      id: "OP07-100_p2",
      artId: "OP07-100_p2",
      setCode: "OP07",
      collectorNumber: "100",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-100_p2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "C",
  setId: "OP07",
  cost: 4,
  power: 5000,
  counter: 2000,
  traits: ["Scientist", "Egghead"],
  attribute: "wisdom",
  effect:
    "[On Play] If you have 2 or less Life cards, draw 2 cards and trash 2 card from your hand. [Trigger] If your Leader is [Vegapunk], play this card.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "lifeCount",
            player: "self",
            comparison: "lte",
            value: 2,
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 2,
          },
        ],
      },
      {
        trigger: "trigger",
        conditions: [
          {
            condition: "leaderName",
            name: "Vegapunk",
          },
        ],
        actions: [
          {
            action: "playThisCard",
          },
        ],
      },
    ],
  },
  i18n: op07Edison100I18n,
};
