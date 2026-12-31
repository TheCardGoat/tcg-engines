import type { CharacterCard } from "@tcg/op-types";
import { eb01Cavendish012I18n } from "./eb01-012-cavendish.i18n.ts";

export const eb01Cavendish012: CharacterCard = {
  id: "EB01-012",
  canonicalId: "EB01-012",
  slug: "cavendish/eb01-012",
  name: "Cavendish",
  printings: [
    {
      id: "EB01-012",
      artId: "EB01-012",
      setCode: "EB01",
      collectorNumber: "012",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-012.jpg",
    },
    {
      id: "EB01-012_p1",
      artId: "EB01-012_p1",
      setCode: "EB01",
      collectorNumber: "012",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-012_p1.jpg",
    },
    {
      id: "EB01-012_r1",
      artId: "EB01-012_r1",
      setCode: "EB01",
      collectorNumber: "012",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-012_r1.jpg",
    },
    {
      id: "EB01-012_p3",
      artId: "EB01-012_p3",
      setCode: "EB01",
      collectorNumber: "012",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-012_p3.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "SR",
  setId: "EB01",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Supernovas", "Beautiful Pirates"],
  attribute: "slash",

  effect:
    "[On Play]/[When Attacking] If your Leader has the [Supernovas] type and you have no other [Cavendish] Characters, set up to 2 of your DON!! cards as active.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "compound",
            operator: "and",
            conditions: [
              {
                condition: "leaderTrait",
                trait: "Supernovas",
                match: "exact",
              },
              {
                condition: "notHasCard",
                player: "self",
                zone: "character",
                filters: [
                  {
                    filter: "excludeSelf",
                  },
                  {
                    filter: "name",
                    value: "Cavendish",
                  },
                ],
              },
            ],
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["costArea"],
              count: {
                amount: 2,
                upTo: true,
              },
            },
          },
        ],
      },
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "compound",
            operator: "and",
            conditions: [
              {
                condition: "leaderTrait",
                trait: "Supernovas",
                match: "exact",
              },
              {
                condition: "notHasCard",
                player: "self",
                zone: "character",
                filters: [
                  {
                    filter: "excludeSelf",
                  },
                  {
                    filter: "name",
                    value: "Cavendish",
                  },
                ],
              },
            ],
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["costArea"],
              count: {
                amount: 2,
                upTo: true,
              },
            },
          },
        ],
      },
    ],
  },
  i18n: eb01Cavendish012I18n,
};
