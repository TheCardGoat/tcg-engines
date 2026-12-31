import type { EventCard } from "@tcg/op-types";
import { op02ThreeSwordStyleOniGiri045I18n } from "./op02-045-three-sword-style-oni-giri.i18n.ts";

export const op02ThreeSwordStyleOniGiri045: EventCard = {
  id: "OP02-045",
  canonicalId: "OP02-045",
  slug: "three-sword-style-oni-giri",
  name: "Three Sword Style Oni Giri",
  printings: [
    {
      id: "OP02-045",
      artId: "OP02-045",
      setCode: "OP02",
      collectorNumber: "045",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-045.jpg",
    },
    {
      id: "OP02-045_p1",
      artId: "OP02-045_p1",
      setCode: "OP02",
      collectorNumber: "045",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-045_p1.png",
    },
  ],
  cardType: "event",
  color: ["green"],
  rarity: "C",
  setId: "OP02",
  cost: 3,
  traits: ["FILM", "Supernovas", "Straw Hat Crew"],
  effect:
    "[Counter] Up to 1 of your Leader or Character cards gains +6000 power during this battle. Then, play up to 1 Character card with a cost of 3 or less and no base effect from your hand. [Trigger] Rest up to 1 of your opponent's Leader or Character cards with a cost of 5 or less.",
  effects: {
    effects: [
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: 6000,
            duration: "thisBattle",
          },
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand",
            },
            count: {
              amount: 1,
              upTo: true,
            },
            filters: [
              {
                filter: "noBaseEffect",
              },
              {
                filter: "cost",
                comparison: "lte",
                value: 3,
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["leader", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 5,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op02ThreeSwordStyleOniGiri045I18n,
};
