import type { CharacterCard } from "@tcg/op-types";
import { op12MonkeyDLuffy015I18n } from "./op12-015-monkey-d-luffy.i18n.ts";

export const op12MonkeyDLuffy015: CharacterCard = {
  id: "OP12-015",
  canonicalId: "OP12-015",
  slug: "monkey-d-luffy/op12-015",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "OP12-015",
      artId: "OP12-015",
      setCode: "OP12",
      collectorNumber: "015",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-015_v4cyDJA.jpg",
    },
    {
      id: "OP12-015_p1",
      artId: "OP12-015_p1",
      setCode: "OP12",
      collectorNumber: "015",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-015_p1_J5H7muC.jpg",
    },
    {
      id: "OP12-015_p2",
      artId: "OP12-015_p2",
      setCode: "OP12",
      collectorNumber: "015",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-015_p2.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "OP12",
  cost: 4,
  power: 4000,
  counter: 1000,
  traits: ["Supernovas", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "If you have a total of 2 or more given DON!! cards, this Character gains +2000 power.\n[On Play] You may reveal 2 Events from your hand: Play up to 1 red Character card with 3000 power or less from your hand. Then, give up to 1 rested DON!! card to your Leader or 1 of your Characters.",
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
                filter: "cardCategory",
                value: "event",
              },
            ],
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
                filter: "power",
                comparison: "lte",
                value: 3000,
              },
              {
                filter: "color",
                value: "red",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
          },
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 1,
              upTo: true,
            },
            donState: "rested",
          },
        ],
        optional: true,
      },
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "givenDonCount",
            player: "self",
            comparison: "gte",
            value: 2,
          },
        ],
        actions: [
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
            value: 2000,
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: op12MonkeyDLuffy015I18n,
};
