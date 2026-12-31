import type { CharacterCard } from "@tcg/op-types";
import { op03CharlotteLinlin114I18n } from "./op03-114-charlotte-linlin.i18n.ts";

export const op03CharlotteLinlin114: CharacterCard = {
  id: "OP03-114",
  canonicalId: "OP03-114",
  slug: "charlotte-linlin/op03-114",
  name: "Charlotte Linlin",
  printings: [
    {
      id: "OP03-114",
      artId: "OP03-114",
      setCode: "OP03",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-114.jpg",
    },
    {
      id: "OP03-114_p1",
      artId: "OP03-114_p1",
      setCode: "OP03",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-114_p1.jpg",
    },
    {
      id: "OP03-114_p2",
      artId: "OP03-114_p2",
      setCode: "OP03",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-114_p2.jpg",
    },
    {
      id: "OP03-114_p3",
      artId: "OP03-114_p3",
      setCode: "OP03",
      collectorNumber: "114",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-114_p3.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SR",
  setId: "OP03",
  cost: 10,
  power: 12000,
  traits: ["The Four Emperors", "Big Mom Pirates"],
  attribute: "special",

  effect:
    "[On Play] If your Leader has the {Big Mom Pirates} type, add up to 1 card from the top of your deck to the top of your Life cards. Then, trash up to 1 card from the top of your opponent's Life cards.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "leaderTrait",
            trait: "Big Mom Pirates",
            match: "exact",
          },
        ],
        actions: [
          {
            action: "addToLife",
            target: {
              player: "self",
              zones: ["deck"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            position: "top",
          },
          {
            action: "removeFromLife",
            player: "opponent",
            count: {
              amount: 1,
              upTo: true,
            },
            destination: "trash",
          },
        ],
      },
    ],
  },
  i18n: op03CharlotteLinlin114I18n,
};
