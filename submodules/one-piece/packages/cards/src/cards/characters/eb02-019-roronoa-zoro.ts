import type { CharacterCard } from "@tcg/op-types";
import { eb02RoronoaZoro019I18n } from "./eb02-019-roronoa-zoro.i18n.ts";

export const eb02RoronoaZoro019: CharacterCard = {
  id: "EB02-019",
  canonicalId: "EB02-019",
  slug: "roronoa-zoro/eb02-019",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "EB02-019",
      artId: "EB02-019",
      setCode: "EB02",
      collectorNumber: "019",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-019.jpg",
    },
    {
      id: "EB02-019_p1",
      artId: "EB02-019_p1",
      setCode: "EB02",
      collectorNumber: "019",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB02-019_p1.png",
    },
    {
      id: "EB02-019_p2",
      artId: "EB02-019_p2",
      setCode: "EB02",
      collectorNumber: "019",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB02-019_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "EB02",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["East Blue", "Straw Hat Crew"],
  attribute: "slash",
  effect:
    'If your opponent has 2 or more Characters, this Character can attack Characters on the turn in which it is played.\n[On Play] If your Leader has the "Straw Hat Crew" type, rest up to 1 of your opponent\'s Characters with a cost of 4 or less.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Straw Hat Crew",
            match: "exact",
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
                  value: 4,
                },
              ],
            },
          },
        ],
      },
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "zoneCount",
            player: "opponent",
            zone: "character",
            comparison: "gte",
            value: 2,
          },
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            keyword: "rushCharacter",
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: eb02RoronoaZoro019I18n,
};
