import type { CharacterCard } from "@tcg/op-types";
import { op03Shirahoshi116I18n } from "./op03-116-shirahoshi.i18n.ts";

export const op03Shirahoshi116: CharacterCard = {
  id: "OP03-116",
  canonicalId: "OP03-116",
  slug: "shirahoshi/op03-116",
  name: "Shirahoshi",
  printings: [
    {
      id: "OP03-116",
      artId: "OP03-116",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-116.jpg",
    },
    {
      id: "OP03-116_p5",
      artId: "OP03-116_p5",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-116_p5.jpg",
    },
    {
      id: "OP03-116_p6",
      artId: "OP03-116_p6",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-116_p6.jpg",
      label: "Shirahoshi (OP03-116) (Full Art)",
    },
    {
      id: "OP03-116_p8",
      artId: "OP03-116_p8",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-116_p8.jpg",
    },
    {
      id: "OP03-116_r1",
      artId: "OP03-116_r1",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP03-116_r1.jpg",
      label: "Shirahoshi (OP03-116) (Reprint)",
    },
    {
      id: "OP03-116_p1",
      artId: "OP03-116_p1",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-116_p1.png",
    },
    {
      id: "OP03-116_p2",
      artId: "OP03-116_p2",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-116_p2.png",
    },
    {
      id: "OP03-116_p3",
      artId: "OP03-116_p3",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-116_p3.png",
    },
    {
      id: "OP03-116_p7",
      artId: "OP03-116_p7",
      setCode: "OP03",
      collectorNumber: "116",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP03-116_p7.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "UC",
  setId: "OP03",
  cost: 5,
  power: 0,
  counter: 1000,
  traits: ["Merfolk"],
  attribute: "wisdom",
  effect: "[On Play] Draw 3 cards and trash 2 cards from your hand. [Trigger] Play this card.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 3,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 2,
          },
        ],
      },
      {
        trigger: "trigger",
        actions: [
          {
            action: "playThisCard",
          },
        ],
      },
    ],
  },
  i18n: op03Shirahoshi116I18n,
};
