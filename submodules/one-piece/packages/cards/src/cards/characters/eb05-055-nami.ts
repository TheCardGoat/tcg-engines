import type { CharacterCard } from "@tcg/op-types";
import { eb05Nami055I18n } from "./eb05-055-nami.i18n.ts";

export const eb05Nami055: CharacterCard = {
  id: "EB05-055",
  canonicalId: "EB05-055",
  slug: "nami/eb05-055",
  name: "Nami",
  printings: [
    {
      id: "EB05-055",
      artId: "EB05-055",
      setCode: "EB05",
      collectorNumber: "055",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-055.png",
    },
    {
      id: "EB05-055_p1",
      artId: "EB05-055_p1",
      setCode: "EB05",
      collectorNumber: "055",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-055_p1.png",
    },
    {
      id: "EB05-055_p2",
      artId: "EB05-055_p2",
      setCode: "EB05",
      collectorNumber: "055",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-055_p2.png",
    },
    {
      id: "EB05-055_p3",
      artId: "EB05-055_p3",
      setCode: "EB05",
      collectorNumber: "055",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-055_p3.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SR",
  setId: "EB05",
  cost: 5,
  power: 6000,
  trigger: "You may trash 1 card from your hand: If you have 2 or less Life cards, play this card.",
  traits: ["East Blue", "Straw Hat Crew"],
  attribute: "wisdom",
  effect:
    "[Your Turn] [On Play] If your Leader has the <Wisdom> attribute, add up to 1 card from the top of your deck to the top of your Life cards.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "turn",
            value: "your",
          },
          {
            condition: "leaderAttribute",
            attribute: "wisdom",
          },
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
        ],
      },
      {
        trigger: "trigger",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "playThisCard",
            condition: {
              condition: "lifeCount",
              player: "self",
              comparison: "lte",
              value: 2,
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: eb05Nami055I18n,
};
