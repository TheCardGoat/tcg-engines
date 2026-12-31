import type { CharacterCard } from "@tcg/op-types";
import { op04Sabo083I18n } from "./op04-083-sabo.i18n.ts";

export const op04Sabo083: CharacterCard = {
  id: "OP04-083",
  canonicalId: "OP04-083",
  slug: "sabo/op04-083",
  name: "Sabo",
  printings: [
    {
      id: "OP04-083",
      artId: "OP04-083",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP04-083.jpg",
    },
    {
      id: "OP04-083_p1",
      artId: "OP04-083_p1",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP04-083_p1.jpg",
    },
    {
      id: "OP04-083_p2",
      artId: "OP04-083_p2",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP04-083_p2.jpg",
    },
    {
      id: "OP04-083_r1",
      artId: "OP04-083_r1",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP04-083_r1.jpg",
    },
    {
      id: "OP04-083_r3",
      artId: "OP04-083_r3",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP04-083_r3.jpg",
    },
    {
      id: "OP04-083_p3",
      artId: "OP04-083_p3",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP04-083_p3.png",
    },
    {
      id: "OP04-083_p5",
      artId: "OP04-083_p5",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP04-083_p5.png",
    },
    {
      id: "OP04-083_r2",
      artId: "OP04-083_r2",
      setCode: "OP04",
      collectorNumber: "083",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP04-083_r2.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "SR",
  setId: "OP04",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Dressrosa", "Revolutionary Army"],
  attribute: "special",

  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.) [On Play] None of your Characters can be K.O.'d by effects until the start of your next turn. Then, draw 2 cards and trash 2 cards from your hand.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "cannotBeKod",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: "all",
              },
            },
            duration: "untilStartOfNextTurn",
            restriction: "byEffect",
          },
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 2,
          },
        ],
      },
    ],
  },
  i18n: op04Sabo083I18n,
};
