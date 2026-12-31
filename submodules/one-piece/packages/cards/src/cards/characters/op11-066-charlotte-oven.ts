import type { CharacterCard } from "@tcg/op-types";
import { op11CharlotteOven066I18n } from "./op11-066-charlotte-oven.i18n.ts";

export const op11CharlotteOven066: CharacterCard = {
  id: "OP11-066",
  canonicalId: "OP11-066",
  slug: "charlotte-oven/op11-066",
  name: "Charlotte Oven",
  printings: [
    {
      id: "OP11-066",
      artId: "OP11-066",
      setCode: "OP11",
      collectorNumber: "066",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP11-066.jpg",
    },
    {
      id: "OP11-066_r1",
      artId: "OP11-066_r1",
      setCode: "OP11",
      collectorNumber: "066",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP11-066_r1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "R",
  setId: "OP11",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Big Mom Pirates"],
  attribute: "special",
  effect:
    "[Activate: Main] You may rest this Character: Choose a cost and reveal 1 card from the top of your opponent's deck. If the revealed card has the chosen cost, K.O. up to 1 of your opponent's Characters with a base cost of 3 or less. Then, add up to 1 DON!! card from your DON!! deck and rest it.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restThisCard",
          },
        ],
        actions: [
          {
            action: "guessTopDeckCost",
            player: "opponent",
            onMatch: [
              {
                action: "ko",
                target: {
                  player: "opponent",
                  zones: ["character"],
                  count: {
                    amount: 1,
                    upTo: true,
                  },
                  filters: [
                    {
                      filter: "baseCost",
                      comparison: "lte",
                      value: 3,
                    },
                  ],
                },
              },
              {
                action: "addDon",
                count: {
                  amount: 1,
                  upTo: true,
                },
                state: "rested",
              },
            ],
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op11CharlotteOven066I18n,
};
