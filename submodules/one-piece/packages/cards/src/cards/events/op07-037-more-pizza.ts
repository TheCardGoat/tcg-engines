import type { EventCard } from "@tcg/op-types";
import { op07MorePizza037I18n } from "./op07-037-more-pizza.i18n.ts";

export const op07MorePizza037: EventCard = {
  id: "OP07-037",
  canonicalId: "OP07-037",
  slug: "more-pizza",
  name: "More Pizza!!",
  printings: [
    {
      id: "OP07-037",
      artId: "OP07-037",
      setCode: "OP07",
      collectorNumber: "037",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-037.jpg",
    },
    {
      id: "OP07-037_p1",
      artId: "OP07-037_p1",
      setCode: "OP07",
      collectorNumber: "037",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-037_p1.png",
    },
    {
      id: "OP07-037_r1",
      artId: "OP07-037_r1",
      setCode: "OP07",
      collectorNumber: "037",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-037_r1.png",
    },
  ],
  cardType: "event",
  color: ["green"],
  rarity: "UC",
  setId: "OP07",
  cost: 1,
  traits: ["Supernovas", "Bonney Pirates"],
  effect:
    "[Main] Look at 5 cards from the top of your deck; reveal up to 1 [Supernovas] type card other than [More Pizza!!] and add it to your hand. Then, place the rest at the bottom of your deck in any order. [Trigger] Draw 1 card.",
  effects: {
    effects: [
      {
        trigger: "main",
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
                filter: "excludeName",
                value: "More Pizza!!",
              },
              {
                filter: "trait",
                value: "Supernovas",
                match: "exact",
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
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: op07MorePizza037I18n,
};
