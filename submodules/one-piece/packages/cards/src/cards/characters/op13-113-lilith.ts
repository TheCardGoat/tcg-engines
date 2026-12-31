import type { CharacterCard } from "@tcg/op-types";
import { op13Lilith113I18n } from "./op13-113-lilith.i18n.ts";

export const op13Lilith113: CharacterCard = {
  id: "OP13-113",
  canonicalId: "OP13-113",
  slug: "lilith/op13-113",
  name: "Lilith",
  printings: [
    {
      id: "OP13-113",
      artId: "OP13-113",
      setCode: "OP13",
      collectorNumber: "113",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-113_7rwG6l3.jpg",
    },
    {
      id: "OP13-113_p1",
      artId: "OP13-113_p1",
      setCode: "OP13",
      collectorNumber: "113",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-113_p1_Tn6Q6cv.jpg",
    },
    {
      id: "OP13-113_p2",
      artId: "OP13-113_p2",
      setCode: "OP13",
      collectorNumber: "113",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-113_p2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP13",
  cost: 1,
  power: 2000,
  counter: 1000,
  trigger: "Activate this card's [On Play] effect.",
  traits: ["Egghead", "Scientist"],
  attribute: "wisdom",
  effect:
    "[On Play] Look at 4 cards from the top of your deck; reveal up to 1 card with a [Trigger] other than [Lilith] and add it to your hand. Then, place the rest at the bottom of your deck in any order.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "search",
            lookCount: 4,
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
                filter: "excludeName",
                value: "Lilith",
              },
              {
                filter: "hasTrigger",
                value: true,
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "activateEffect",
            effectTrigger: "onPlay",
          },
        ],
      },
    ],
  },
  i18n: op13Lilith113I18n,
};
