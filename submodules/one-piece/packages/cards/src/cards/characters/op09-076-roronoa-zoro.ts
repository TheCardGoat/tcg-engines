import type { CharacterCard } from "@tcg/op-types";
import { op09RoronoaZoro076I18n } from "./op09-076-roronoa-zoro.i18n.ts";

export const op09RoronoaZoro076: CharacterCard = {
  id: "OP09-076",
  canonicalId: "OP09-076",
  slug: "roronoa-zoro/op09-076",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "OP09-076",
      artId: "OP09-076",
      setCode: "OP09",
      collectorNumber: "076",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-076.jpg",
    },
    {
      id: "OP09-076_p2",
      artId: "OP09-076_p2",
      setCode: "OP09",
      collectorNumber: "076",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-076_p2.jpg",
      label: "Roronoa Zoro - OP09-076 (Alternate Art)",
    },
    {
      id: "OP09-076_r2",
      artId: "OP09-076_r2",
      setCode: "OP09",
      collectorNumber: "076",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP09-076_r2.jpg",
    },
    {
      id: "OP09-076_p1",
      artId: "OP09-076_p1",
      setCode: "OP09",
      collectorNumber: "076",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-076_p1.png",
    },
    {
      id: "OP09-076_r1",
      artId: "OP09-076_r1",
      setCode: "OP09",
      collectorNumber: "076",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP09-076_r1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "R",
  setId: "OP09",
  cost: 3,
  power: 5000,
  traits: ["Straw Hat Crew"],
  attribute: "slash",
  effect:
    "[On Play] You may return 1 or more DON!! cards from your field to your DON!! deck: Add up to 1 DON!! card from your DON!! deck and set it as active.",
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
            action: "addDon",
            count: {
              amount: 1,
              upTo: true,
            },
            state: "active",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op09RoronoaZoro076I18n,
};
