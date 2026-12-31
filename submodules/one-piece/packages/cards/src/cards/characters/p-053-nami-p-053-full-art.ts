import type { CharacterCard } from "@tcg/op-types";
import { prb01NamiP053FullArt053I18n } from "./p-053-nami-p-053-full-art.i18n.ts";

export const prb01NamiP053FullArt053: CharacterCard = {
  id: "P-053",
  canonicalId: "P-053",
  slug: "nami-p-053-full-art",
  name: "Nami",
  printings: [
    {
      id: "P-053",
      artId: "P-053",
      setCode: "P",
      collectorNumber: "053",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-053_p3.jpg",
      label: "Nami (P-053) (Full Art)",
    },
    {
      id: "P-053_p2",
      artId: "P-053_p2",
      setCode: "P",
      collectorNumber: "053",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-053_p2.jpg",
      label: "Nami (P-053) (Jolly Roger Foil)",
    },
    {
      id: "P-053_r1",
      artId: "P-053_r1",
      setCode: "P",
      collectorNumber: "053",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-053_r1.jpg",
      label: "Nami (P-053) (Reprint)",
    },
    {
      id: "P-053_p3",
      artId: "P-053_p3",
      setCode: "P",
      collectorNumber: "053",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-053_p3.png",
    },
    {
      id: "P-053_p4",
      artId: "P-053_p4",
      setCode: "P",
      collectorNumber: "053",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-053_p4.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "P",
  setId: "P",
  cost: 1,
  power: 1000,
  counter: 2000,
  traits: ["Straw Hat Crew"],
  attribute: "wisdom",
  effect:
    "[On Play] If you have 3 or less cards in your hand, return up to 1 of your opponent's Characters with a cost of 3 or less to the owner's hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "handCount",
            player: "self",
            comparison: "lte",
            value: 3,
          },
        ],
        actions: [
          {
            action: "returnToHand",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 3,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: prb01NamiP053FullArt053I18n,
};
