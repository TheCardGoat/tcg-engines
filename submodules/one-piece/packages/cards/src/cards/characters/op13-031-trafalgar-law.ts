import type { CharacterCard } from "@tcg/op-types";
import { op13TrafalgarLaw031I18n } from "./op13-031-trafalgar-law.i18n.ts";

export const op13TrafalgarLaw031: CharacterCard = {
  id: "OP13-031",
  canonicalId: "OP13-031",
  slug: "trafalgar-law/op13-031",
  name: "Trafalgar Law",
  printings: [
    {
      id: "OP13-031",
      artId: "OP13-031",
      setCode: "OP13",
      collectorNumber: "031",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-031_RqMf0Sh.jpg",
    },
    {
      id: "OP13-031_p1",
      artId: "OP13-031_p1",
      setCode: "OP13",
      collectorNumber: "031",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-031_p1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "OP13",
  cost: 6,
  power: 6000,
  traits: ["FILM", "Supernovas", "Heart Pirates"],
  attribute: "slash",
  effect:
    "If you have 1 or less Life cards, this Character gains [Blocker].\n[On Play] You may return 1 of your Characters to the owner's hand: Play up to 1 Character card with a cost of 5 or less from your hand rested.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [{ cost: "returnCharacter", amount: 1 }],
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
                value: 5,
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
            playState: "rested",
          },
        ],
        optional: true,
      },
    ],
    permanentEffects: [
      {
        conditions: [{ condition: "lifeCount", player: "self", comparison: "lte", value: 1 }],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: 1 },
              self: true,
            },
            keyword: "blocker",
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: op13TrafalgarLaw031I18n,
};
