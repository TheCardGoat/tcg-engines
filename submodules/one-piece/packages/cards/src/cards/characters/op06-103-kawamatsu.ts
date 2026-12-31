import type { CharacterCard } from "@tcg/op-types";
import { op06Kawamatsu103I18n } from "./op06-103-kawamatsu.i18n.ts";

export const op06Kawamatsu103: CharacterCard = {
  id: "OP06-103",
  canonicalId: "OP06-103",
  slug: "kawamatsu/op06-103",
  name: "Kawamatsu",
  printings: [
    {
      id: "OP06-103",
      artId: "OP06-103",
      setCode: "OP06",
      collectorNumber: "103",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-103.jpg",
    },
    {
      id: "OP06-103_r1",
      artId: "OP06-103_r1",
      setCode: "OP06",
      collectorNumber: "103",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-103_r1.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "C",
  setId: "OP06",
  cost: 3,
  power: 5000,
  traits: ["Fish-Man", "Land of Wano", "The Akazaya Nine"],
  attribute: "slash",
  effect:
    "[When Attacking] You may trash 2 cards from your hand: Add up to 1 of your Characters with 0 power to the top or bottom of the owner's Life cards face-up.",
  trigger: "If your opponent has 3 or less Life cards, play this card.",
  effects: {
    effects: [
      {
        trigger: "trigger",
        conditions: [{ condition: "lifeCount", player: "opponent", comparison: "lte", value: 3 }],
        actions: [{ action: "playThisCard" }],
      },
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "trashFromHand",
            amount: 2,
          },
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "power",
                  comparison: "eq",
                  value: 0,
                },
              ],
            },
            position: "choice",
            faceUp: true,
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op06Kawamatsu103I18n,
};
