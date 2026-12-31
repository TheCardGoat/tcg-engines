import type { CharacterCard } from "@tcg/op-types";
import { op09PortgasDAce035I18n } from "./op09-035-portgas-d-ace.i18n.ts";

export const op09PortgasDAce035: CharacterCard = {
  id: "OP09-035",
  canonicalId: "OP09-035",
  slug: "portgas-d-ace/op09-035",
  name: "Portgas.D.Ace",
  printings: [
    {
      id: "OP09-035",
      artId: "OP09-035",
      setCode: "OP09",
      collectorNumber: "035",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-035.jpg",
    },
    {
      id: "OP09-035_r1",
      artId: "OP09-035_r1",
      setCode: "OP09",
      collectorNumber: "035",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-035_r1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "UC",
  setId: "OP09",
  cost: 5,
  power: 5000,
  counter: 2000,
  traits: ["ODYSSEY", "Whitebeard Pirates"],
  attribute: "special",
  effect:
    "[On Play] If you have 2 or more rested Characters, rest up to 1 of your opponent's Characters with a cost of 5 or less.",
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
            ],
          },
        ],
        actions: [
          {
            action: "rest",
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
                  value: 5,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: op09PortgasDAce035I18n,
};
