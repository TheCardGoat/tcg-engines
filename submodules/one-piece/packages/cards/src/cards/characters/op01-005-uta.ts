import type { CharacterCard } from "@tcg/op-types";
import { op01Uta005I18n } from "./op01-005-uta.i18n.ts";

export const op01Uta005: CharacterCard = {
  id: "OP01-005",
  canonicalId: "OP01-005",
  slug: "uta/op01-005",
  name: "Uta",
  printings: [
    {
      id: "OP01-005",
      artId: "OP01-005",
      setCode: "OP01",
      collectorNumber: "005",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-005.jpg",
    },
    {
      id: "OP01-005_p1",
      artId: "OP01-005_p1",
      setCode: "OP01",
      collectorNumber: "005",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-005_p1.png",
    },
    {
      id: "OP01-005_p2",
      artId: "OP01-005_p2",
      setCode: "OP01",
      collectorNumber: "005",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-005_p2.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "R",
  setId: "OP01",
  cost: 4,
  power: 4000,
  traits: ["FILM"],
  attribute: "special",
  effect:
    "[On Play] Add up to 1 red Character card other than [Uta] with a cost of 3 or less from your trash to your hand.  This card has been officially errata'd.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "self",
              zones: ["trash"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "color",
                  value: "red",
                },
                {
                  filter: "cardCategory",
                  value: "character",
                },
                {
                  filter: "excludeName",
                  value: "Uta",
                },
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op01Uta005I18n,
};
