import type { LeaderCard } from "@tcg/op-types";
import { op02EdwardNewgate001I18n } from "./op02-001-edward-newgate.i18n.ts";

export const op02EdwardNewgate001: LeaderCard = {
  id: "OP02-001",
  canonicalId: "OP02-001",
  slug: "edward-newgate/op02-001",
  name: "Edward.Newgate",
  printings: [
    {
      id: "OP02-001",
      artId: "OP02-001",
      setCode: "OP02",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-001.jpg",
    },
    {
      id: "OP02-001_p1",
      artId: "OP02-001_p1",
      setCode: "OP02",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-001_p1.jpg",
    },
    {
      id: "OP02-001_p2",
      artId: "OP02-001_p2",
      setCode: "OP02",
      collectorNumber: "001",
      rarity: "L",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-001_p2.png",
    },
  ],
  cardType: "leader",
  color: ["red"],
  rarity: "L",
  setId: "OP02",
  power: 6000,
  life: 6,
  traits: ["The Four Emperors", "Whitebeard Pirates"],
  attribute: "special",
  effect: "[End of Your Turn] Add 1 card from the top of your Life cards to your hand.",
  effects: {
    effects: [
      {
        trigger: "endOfYourTurn",
        actions: [
          {
            action: "removeFromLife",
            player: "self",
            count: {
              amount: 1,
            },
            destination: "hand",
            position: "top",
          },
        ],
      },
    ],
  },
  i18n: op02EdwardNewgate001I18n,
};
