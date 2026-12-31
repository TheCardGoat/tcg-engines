import type { CharacterCard } from "@tcg/op-types";
import { op07Crocodile040I18n } from "./op07-040-crocodile.i18n.ts";

export const op07Crocodile040: CharacterCard = {
  id: "OP07-040",
  canonicalId: "OP07-040",
  slug: "crocodile/op07-040",
  name: "Crocodile",
  printings: [
    {
      id: "OP07-040",
      artId: "OP07-040",
      setCode: "OP07",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-040.jpg",
    },
    {
      id: "OP07-040_p2",
      artId: "OP07-040_p2",
      setCode: "OP07",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-040_p2.jpg",
    },
    {
      id: "OP07-040_p3",
      artId: "OP07-040_p3",
      setCode: "OP07",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-040_p3.jpg",
      label: "Crocodile - OP07-040 (Alternate Art)",
    },
    {
      id: "OP07-040_r1",
      artId: "OP07-040_r1",
      setCode: "OP07",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-040_r1.jpg",
      label: "Crocodile - OP07-040 (Reprint)",
    },
    {
      id: "OP07-040_p1",
      artId: "OP07-040_p1",
      setCode: "OP07",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-040_p1.png",
    },
    {
      id: "OP07-040_p4",
      artId: "OP07-040_p4",
      setCode: "OP07",
      collectorNumber: "040",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-040_p4.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "UC",
  setId: "OP07",
  cost: 4,
  power: 5000,
  counter: 2000,
  traits: ["The Seven Warlords of the Sea", "Baroque Works"],
  attribute: "special",
  effect:
    "[On Play] (1) (You may rest the specified number of DON!! cards in your cost area.): Return up to 1 Character with a cost of 2 or less to the owner's hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "restDon",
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
                  filter: "cost",
                  comparison: "lte",
                  value: 2,
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op07Crocodile040I18n,
};
