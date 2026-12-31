import type { CharacterCard } from "@tcg/op-types";
import { op02Koby098I18n } from "./op02-098-koby.i18n.ts";

export const op02Koby098: CharacterCard = {
  id: "OP02-098",
  canonicalId: "OP02-098",
  slug: "koby/op02-098",
  name: "Koby",
  printings: [
    {
      id: "OP02-098",
      artId: "OP02-098",
      setCode: "OP02",
      collectorNumber: "098",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-098.jpg",
    },
    {
      id: "OP02-098_p1",
      artId: "OP02-098_p1",
      setCode: "OP02",
      collectorNumber: "098",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-098_p1.png",
    },
    {
      id: "OP02-098_r1",
      artId: "OP02-098_r1",
      setCode: "OP02",
      collectorNumber: "098",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-098_r1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "R",
  setId: "OP02",
  cost: 3,
  power: 4000,
  counter: 1000,
  traits: ["Navy"],
  attribute: "strike",
  effect:
    "[On Play] You may trash 1 card from your hand: K.O. up to 1 of your opponent's Characters with a cost of 3 or less.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op02Koby098I18n,
};
