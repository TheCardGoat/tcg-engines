import type { CharacterCard } from "@tcg/op-types";
import { eb02Enel052I18n } from "./eb02-052-enel.i18n.ts";

export const eb02Enel052: CharacterCard = {
  id: "EB02-052",
  canonicalId: "EB02-052",
  slug: "enel/eb02-052",
  name: "Enel",
  printings: [
    {
      id: "EB02-052",
      artId: "EB02-052",
      setCode: "EB02",
      collectorNumber: "052",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-052.jpg",
    },
    {
      id: "EB02-052_p1",
      artId: "EB02-052_p1",
      setCode: "EB02",
      collectorNumber: "052",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-052_p1.jpg",
      label: "Enel (Alternate Art)",
    },
    {
      id: "EB02-052_p2",
      artId: "EB02-052_p2",
      setCode: "EB02",
      collectorNumber: "052",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB02-052_p2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SR",
  setId: "EB02",
  cost: 10,
  power: 11000,
  traits: ["Sky Island"],
  attribute: "special",
  effect:
    'If your Leader has the "Sky Island" type, this Character gains [Rush].\n[When Attacking] You may trash 1 card from your hand: If you have 1 or less Life cards, add up to 1 card from the top of your deck to the top of your Life cards. Then, this Character gains +1000 power during this turn.',
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        postCostConditions: [
          { condition: "lifeCount", player: "self", comparison: "lte", value: 1 },
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: ["deck"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            position: "top",
          },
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
            value: 1000,
            duration: "thisTurn",
          },
        ],
        optional: true,
      },
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Sky Island",
            match: "exact",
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
            keyword: "rush",
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: eb02Enel052I18n,
};
