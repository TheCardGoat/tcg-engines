import type { CharacterCard } from "@tcg/op-types";
import { op07Sanji064I18n } from "./op07-064-sanji.i18n.ts";

export const op07Sanji064: CharacterCard = {
  id: "OP07-064",
  canonicalId: "OP07-064",
  slug: "sanji/op07-064",
  name: "Sanji",
  printings: [
    {
      id: "OP07-064",
      artId: "OP07-064",
      setCode: "OP07",
      collectorNumber: "064",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-064.jpg",
    },
    {
      id: "OP07-064_p1",
      artId: "OP07-064_p1",
      setCode: "OP07",
      collectorNumber: "064",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-064_p1.jpg",
    },
    {
      id: "OP07-064_r1",
      artId: "OP07-064_r1",
      setCode: "OP07",
      collectorNumber: "064",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-064_r1.jpg",
    },
    {
      id: "OP07-064_p2",
      artId: "OP07-064_p2",
      setCode: "OP07",
      collectorNumber: "064",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-064_p2.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "SR",
  setId: "OP07",
  cost: 6,
  power: 6000,
  counter: 2000,
  traits: ["Straw Hat Crew"],
  attribute: "strike",

  effect:
    "If the number of DON!! cards on your field is at least 2 less than the number on your opponent's field, give this card in your hand -3 cost. [Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)",
  effects: {
    keywords: ["blocker"],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "donFieldComparison",
            selfComparison: "lte",
            difference: 2,
          },
        ],
        actions: [
          {
            action: "modifyCost",
            target: {
              player: "self",
              zones: ["hand"],
              count: { amount: 1 },
              self: true,
            },
            value: -3,
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: op07Sanji064I18n,
};
