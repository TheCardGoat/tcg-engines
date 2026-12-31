import type { CharacterCard } from "@tcg/op-types";
import { eb03Hina025I18n } from "./eb03-025-hina.i18n.ts";

export const eb03Hina025: CharacterCard = {
  id: "EB03-025",
  canonicalId: "EB03-025",
  slug: "hina/eb03-025",
  name: "Hina",
  printings: [
    {
      id: "EB03-025",
      artId: "EB03-025",
      setCode: "EB03",
      collectorNumber: "025",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB03-025_wuuZxJR.jpg",
    },
    {
      id: "EB03-025_p1",
      artId: "EB03-025_p1",
      setCode: "EB03",
      collectorNumber: "025",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB03-025_p1_TkJFyRd.jpg",
    },
    {
      id: "EB03-025_p2",
      artId: "EB03-025_p2",
      setCode: "EB03",
      collectorNumber: "025",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB03-025_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "EB03",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Navy"],
  attribute: "special",
  effect:
    "[On Play] You may trash 1 card from your hand: Return up to 1 Character with 6000 base power to the owner's hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "any",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "basePower",
                  comparison: "eq",
                  value: 6000,
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: eb03Hina025I18n,
};
