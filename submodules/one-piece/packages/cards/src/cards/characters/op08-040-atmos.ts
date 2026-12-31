import type { CharacterCard } from "@tcg/op-types";
import { op08Atmos040I18n } from "./op08-040-atmos.i18n.ts";

export const op08Atmos040: CharacterCard = {
  id: "OP08-040",
  canonicalId: "OP08-040",
  slug: "atmos/op08-040",
  name: "Atmos",
  printings: [
    {
      id: "OP08-040",
      artId: "OP08-040",
      setCode: "OP08",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP08-040.jpg",
    },
    {
      id: "OP08-040_p1",
      artId: "OP08-040_p1",
      setCode: "OP08",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP08-040_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "UC",
  setId: "OP08",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Whitebeard Pirates"],
  attribute: "slash",
  effect:
    '[On Play] You may reveal 2 cards with a type including "Whitebeard Pirates" from your hand: If your Leader\'s type includes "Whitebeard Pirates", return up to 1 of your opponent\'s Characters with a cost of 4 or less to the owner\'s hand.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "revealFromHand",
            amount: 2,
            filters: [
              {
                filter: "trait",
                value: "Whitebeard Pirates",
                match: "includes",
              },
            ],
          },
        ],
        actions: [
          {
            action: "returnToHand",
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
                  value: 4,
                },
              ],
            },
            condition: {
              condition: "leaderTrait",
              trait: "Whitebeard Pirates",
              match: "includes",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op08Atmos040I18n,
};
