import type { LeaderCard } from "@tcg/op-types";
import { op13Sabo004I18n } from "./op13-004-sabo.i18n.ts";

export const op13Sabo004: LeaderCard = {
  id: "OP13-004",
  canonicalId: "OP13-004",
  slug: "sabo/op13-004",
  name: "Sabo",
  printings: [
    {
      id: "OP13-004",
      artId: "OP13-004",
      setCode: "OP13",
      collectorNumber: "004",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-004_5MtMhxW.jpg",
    },
    {
      id: "OP13-004_p1",
      artId: "OP13-004_p1",
      setCode: "OP13",
      collectorNumber: "004",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-004_p1_EdPEmQv.jpg",
    },
    {
      id: "OP13-004_p2",
      artId: "OP13-004_p2",
      setCode: "OP13",
      collectorNumber: "004",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-004_p2.png",
    },
  ],
  cardType: "leader",
  color: ["red", "black"],
  rarity: "L",
  setId: "OP13",
  power: 5000,
  life: 5,
  traits: ["Dressrosa", "Revolutionary Army"],
  attribute: "special",
  effect:
    "If you have 4 or more Life cards, give this Leader -1000 power.\n[DON!! x1] If you have a Character with a cost of 8 or more, your Leader and all of your Characters gain +1000 power.",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "lifeCount",
            player: "self",
            comparison: "gte",
            value: 4,
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: "all",
              },
              self: true,
            },
            value: -1000,
            duration: "permanent",
          },
        ],
      },
      {
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
          {
            condition: "hasCard",
            player: "self",
            zone: "character",
            filters: [
              {
                filter: "cost",
                comparison: "gte",
                value: 8,
              },
            ],
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: "all",
              },
            },
            value: 1000,
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: op13Sabo004I18n,
};
