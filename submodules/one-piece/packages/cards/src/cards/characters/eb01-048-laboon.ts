import type { CharacterCard } from "@tcg/op-types";
import { eb01Laboon048I18n } from "./eb01-048-laboon.i18n.ts";

export const eb01Laboon048: CharacterCard = {
  id: "EB01-048",
  canonicalId: "EB01-048",
  slug: "laboon/eb01-048",
  name: "Laboon",
  printings: [
    {
      id: "EB01-048",
      artId: "EB01-048",
      setCode: "EB01",
      collectorNumber: "048",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-048.jpg",
    },
    {
      id: "EB01-048_p2",
      artId: "EB01-048_p2",
      setCode: "EB01",
      collectorNumber: "048",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-048_p2.jpg",
    },
    {
      id: "EB01-048_r1",
      artId: "EB01-048_r1",
      setCode: "EB01",
      collectorNumber: "048",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB01-048_r1.jpg",
    },
    {
      id: "EB01-048_p1",
      artId: "EB01-048_p1",
      setCode: "EB01",
      collectorNumber: "048",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB01-048_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "SR",
  setId: "EB01",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Animal"],
  attribute: "strike",

  effect:
    "[Activate:Main]You may rest this Character: Give up to 1 of your opponent's Characters -4 cost during this turn.",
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
            action: "modifyCost",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -4,
            duration: "thisTurn",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: eb01Laboon048I18n,
};
