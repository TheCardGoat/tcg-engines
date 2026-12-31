import type { CharacterCard } from "@tcg/op-types";
import { op14eb04PeronaOp14033033I18n } from "./op14-033-perona-op14-033.i18n.ts";

export const op14eb04PeronaOp14033033: CharacterCard = {
  id: "OP14-033",
  canonicalId: "OP14-033",
  slug: "perona-op14-033",
  name: "Perona",
  printings: [
    {
      id: "OP14-033",
      artId: "OP14-033",
      setCode: "OP14",
      collectorNumber: "033",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-033_uR0ynX1.jpg",
      label: "Perona - OP14-033",
    },
    {
      id: "OP14-033_p1",
      artId: "OP14-033_p1",
      setCode: "OP14",
      collectorNumber: "033",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-033_p1_DLOzgD5.jpg",
      label: "Perona - OP14-033 (Alternate Art)",
    },
    {
      id: "OP14-033_p2",
      artId: "OP14-033_p2",
      setCode: "OP14",
      collectorNumber: "033",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-033_p2.png",
    },
    {
      id: "OP14-033_p3",
      artId: "OP14-033_p3",
      setCode: "OP14",
      collectorNumber: "033",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-033_p3.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "SR",
  setId: "OP14",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Muggy Kingdom", "Thriller Bark Pirates"],
  attribute: "special",
  effect:
    "[On Play] Up to 2 of your opponent's Characters with a cost of 5 or less cannot be rested until the end of your opponent's next End Phase.\n[On K.O.] You may rest 1 of your cards: Play up to 1 green Character card with a cost of 5 or less from your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "cannotBeRested",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 2,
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
            duration: "untilEndOfOpponentNextEndPhase",
          },
        ],
      },
      {
        trigger: "onKo",
        costs: [
          {
            cost: "restCards",
            amount: 1,
          },
        ],
        actions: [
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
                filter: "cost",
                comparison: "lte",
                value: 5,
              },
              {
                filter: "color",
                value: "green",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op14eb04PeronaOp14033033I18n,
};
