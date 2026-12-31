import type { CharacterCard } from "@tcg/op-types";
import { op09Nami070I18n } from "./op09-070-nami.i18n.ts";

export const op09Nami070: CharacterCard = {
  id: "OP09-070",
  canonicalId: "OP09-070",
  slug: "nami/op09-070",
  name: "Nami",
  printings: [
    {
      id: "OP09-070",
      artId: "OP09-070",
      setCode: "OP09",
      collectorNumber: "070",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-070.jpg",
    },
    {
      id: "OP09-070_p1",
      artId: "OP09-070_p1",
      setCode: "OP09",
      collectorNumber: "070",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-070_p1.png",
    },
    {
      id: "OP09-070_r1",
      artId: "OP09-070_r1",
      setCode: "OP09",
      collectorNumber: "070",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-070_r1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "UC",
  setId: "OP09",
  cost: 3,
  power: 2000,
  counter: 2000,
  traits: ["Straw Hat Crew"],
  attribute: "special",
  effect:
    "[On Play] You may return 1 or more DON!! cards from your field to your DON!! deck: Give up to 2 rested DON!! cards to your Leader or 1 of your Characters.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            minimumAmount: 1,
          },
        ],
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 2,
              upTo: true,
            },
            donState: "rested",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op09Nami070I18n,
};
