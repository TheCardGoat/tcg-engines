import type { CharacterCard } from "@tcg/op-types";
import { op01DraculeMihawk070I18n } from "./op01-070-dracule-mihawk.i18n.ts";

export const op01DraculeMihawk070: CharacterCard = {
  id: "OP01-070",
  canonicalId: "OP01-070",
  slug: "dracule-mihawk/op01-070",
  name: "Dracule Mihawk",
  printings: [
    {
      id: "OP01-070",
      artId: "OP01-070",
      setCode: "OP01",
      collectorNumber: "070",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-070.jpg",
    },
    {
      id: "OP01-070_p1",
      artId: "OP01-070_p1",
      setCode: "OP01",
      collectorNumber: "070",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-070_p1.jpg",
    },
    {
      id: "OP01-070_p4",
      artId: "OP01-070_p4",
      setCode: "OP01",
      collectorNumber: "070",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-070_p4.jpg",
      label: "Dracule Mihawk (OP01-070) (Alternate Art)",
    },
    {
      id: "OP01-070_r1",
      artId: "OP01-070_r1",
      setCode: "OP01",
      collectorNumber: "070",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-070_r1.jpg",
    },
    {
      id: "OP01-070_p2",
      artId: "OP01-070_p2",
      setCode: "OP01",
      collectorNumber: "070",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-070_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "SR",
  setId: "OP01",
  cost: 9,
  power: 9000,
  traits: ["The Seven Warlords of the Sea"],
  attribute: "slash",

  effect:
    "[On Play] Place up to 1 Character with a cost of 7 or less at the bottom of the owner's deck.  This card has been officially errata'd.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "returnToDeck",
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
                  value: 7,
                },
              ],
            },
            position: "bottom",
          },
        ],
      },
    ],
  },
  i18n: op01DraculeMihawk070I18n,
};
