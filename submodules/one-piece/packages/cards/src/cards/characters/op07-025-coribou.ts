import type { CharacterCard } from "@tcg/op-types";
import { op07Coribou025I18n } from "./op07-025-coribou.i18n.ts";

export const op07Coribou025: CharacterCard = {
  id: "OP07-025",
  canonicalId: "OP07-025",
  slug: "coribou/op07-025",
  name: "Coribou",
  printings: [
    {
      id: "OP07-025",
      artId: "OP07-025",
      setCode: "OP07",
      collectorNumber: "025",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-025.jpg",
    },
    {
      id: "OP07-025_r1",
      artId: "OP07-025_r1",
      setCode: "OP07",
      collectorNumber: "025",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-025_r1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "C",
  setId: "OP07",
  cost: 3,
  power: 3000,
  traits: ["Supernovas", "Caribou Pirates"],
  attribute: "strike",
  effect: "[On Play] Play up to 1 [Caribou] with a cost of 4 or less from your hand rested.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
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
                filter: "cost",
                comparison: "lte",
                value: 4,
              },
              {
                filter: "name",
                value: "Caribou",
              },
            ],
            playState: "rested",
          },
        ],
      },
    ],
  },
  i18n: op07Coribou025I18n,
};
