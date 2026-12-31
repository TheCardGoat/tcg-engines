import type { CharacterCard } from "@tcg/op-types";
import { op10BasilHawkins109I18n } from "./op10-109-basil-hawkins.i18n.ts";

export const op10BasilHawkins109: CharacterCard = {
  id: "OP10-109",
  canonicalId: "OP10-109",
  slug: "basil-hawkins/op10-109",
  name: "Basil Hawkins",
  printings: [
    {
      id: "OP10-109",
      artId: "OP10-109",
      setCode: "OP10",
      collectorNumber: "109",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-109.jpg",
    },
    {
      id: "OP10-109_p1",
      artId: "OP10-109_p1",
      setCode: "OP10",
      collectorNumber: "109",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-109_p1.jpg",
      label: "Basil Hawkins - OP10-109 (Alternate Art)",
    },
    {
      id: "OP10-109_r1",
      artId: "OP10-109_r1",
      setCode: "OP10",
      collectorNumber: "109",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-109_r1.jpg",
    },
    {
      id: "OP10-109_r2",
      artId: "OP10-109_r2",
      setCode: "OP10",
      collectorNumber: "109",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-109_r2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "R",
  setId: "OP10",
  cost: 4,
  power: 5000,
  counter: 1000,
  trigger: "Draw 2 cards and trash 1 card from your hand.",
  traits: ["Supernovas", "Hawkins Pirates"],
  attribute: "slash",
  effect: "[On K.O.] Trash up to 1 card from the top of your opponent's Life cards.",
  effects: {
    effects: [
      {
        trigger: "onKo",
        actions: [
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
      {
        trigger: "trigger",
        actions: [
          { action: "draw", player: "self", amount: 2 },
          { action: "trashFromHand", player: "self", amount: 1 },
        ],
      },
    ],
  },
  i18n: op10BasilHawkins109I18n,
};
