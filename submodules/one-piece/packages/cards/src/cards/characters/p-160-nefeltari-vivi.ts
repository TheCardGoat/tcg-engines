import type { CharacterCard } from "@tcg/op-types";
import { pNefeltariVivi160I18n } from "./p-160-nefeltari-vivi.i18n.ts";

export const pNefeltariVivi160: CharacterCard = {
  id: "P-160",
  canonicalId: "P-160",
  slug: "nefeltari-vivi/p-160",
  name: "Nefeltari Vivi",
  printings: [
    {
      id: "P-160",
      artId: "P-160",
      setCode: "P",
      collectorNumber: "160",
      rarity: "P",
      imageUrl: "https://asia-en.onepiece-cardgame.com/images/cardlist/card/P-160.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "P",
  setId: "P",
  cost: 3,
  power: 4000,
  counter: 1000,
  trigger: "If you have 2 or less Life cards, play this card.",
  traits: ["Alabasta"],
  attribute: "wisdom",
  effect:
    "[On Play] Look at 5 cards from the top of your deck; reveal up to 1 <Wisdom> attribute card, add it to your hand and place the rest at the bottom of your deck in any order. Then, trash 1 card from your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 5,
            source: {
              player: "self",
              zone: "deck",
            },
            revealCount: {
              amount: 1,
              upTo: true,
            },
            revealFilters: [
              {
                filter: "attribute",
                value: "wisdom",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
        ],
      },
      {
        trigger: "trigger",
        conditions: [
          {
            condition: "lifeCount",
            player: "self",
            comparison: "lte",
            value: 2,
          },
        ],
        actions: [
          {
            action: "playThisCard",
          },
        ],
      },
    ],
  },
  i18n: pNefeltariVivi160I18n,
};
