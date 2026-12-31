import type { EventCard } from "@tcg/op-types";
import { op09GumGumLightning077I18n } from "./op09-077-gum-gum-lightning.i18n.ts";

export const op09GumGumLightning077: EventCard = {
  id: "OP09-077",
  canonicalId: "OP09-077",
  slug: "gum-gum-lightning",
  name: "Gum-Gum Lightning",
  printings: [
    {
      id: "OP09-077",
      artId: "OP09-077",
      setCode: "OP09",
      collectorNumber: "077",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-077.jpg",
    },
    {
      id: "OP09-077_p1",
      artId: "OP09-077_p1",
      setCode: "OP09",
      collectorNumber: "077",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-077_p1.jpg",
    },
    {
      id: "OP09-077_r2",
      artId: "OP09-077_r2",
      setCode: "OP09",
      collectorNumber: "077",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-077_r2.jpg",
      label: "Gum-Gum Lightning (Reprint)",
    },
    {
      id: "OP09-077_p2",
      artId: "OP09-077_p2",
      setCode: "OP09",
      collectorNumber: "077",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-077_p2.png",
    },
    {
      id: "OP09-077_r1",
      artId: "OP09-077_r1",
      setCode: "OP09",
      collectorNumber: "077",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-077_r1.png",
    },
  ],
  cardType: "event",
  color: ["purple"],
  rarity: "UC",
  setId: "OP09",
  cost: 2,
  trigger: "Add up to 1 DON!! card from your DON!! deck and set it as active.",
  traits: ["The Four Emperors", "Straw Hat Crew"],
  effect:
    "[Main] DON!! -2 (You may return the specified number of DON!! cards from your field to your DON!! deck.): K.O. up to 1 of your opponent's Characters with 6000 power or less.",
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "returnDon",
            amount: 2,
          },
        ],
        actions: [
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
                  filter: "power",
                  comparison: "lte",
                  value: 6000,
                },
              ],
            },
          },
        ],
        optional: true,
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "addDon",
            count: { amount: 1, upTo: true },
            state: "active",
          },
        ],
      },
    ],
  },
  i18n: op09GumGumLightning077I18n,
};
