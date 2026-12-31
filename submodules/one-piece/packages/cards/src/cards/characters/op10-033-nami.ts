import type { CharacterCard } from "@tcg/op-types";
import { op10Nami033I18n } from "./op10-033-nami.i18n.ts";

export const op10Nami033: CharacterCard = {
  id: "OP10-033",
  canonicalId: "OP10-033",
  slug: "nami/op10-033",
  name: "Nami",
  printings: [
    {
      id: "OP10-033",
      artId: "OP10-033",
      setCode: "OP10",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-033.jpg",
    },
    {
      id: "OP10-033_p1",
      artId: "OP10-033_p1",
      setCode: "OP10",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-033_p1.png",
    },
    {
      id: "OP10-033_p2",
      artId: "OP10-033_p2",
      setCode: "OP10",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-033_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "UC",
  setId: "OP10",
  cost: 2,
  power: 2000,
  counter: 2000,
  traits: ["ODYSSEY", "Straw Hat Crew"],
  attribute: "special",
  effect:
    "[On Play] If you have 2 or more rested \"ODYSSEY\" type Characters, up to 1 of your opponent's rested DON!! cards will not become active in your opponent's next Refresh Phase.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "zoneCount",
            player: "self",
            zone: "character",
            comparison: "gte",
            value: 2,
            filters: [
              {
                filter: "state",
                value: "rested",
              },
              {
                filter: "trait",
                value: "ODYSSEY",
                match: "exact",
              },
            ],
          },
        ],
        actions: [
          {
            action: "freeze",
            target: {
              player: "opponent",
              zones: ["costArea"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "state",
                  value: "rested",
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op10Nami033I18n,
};
