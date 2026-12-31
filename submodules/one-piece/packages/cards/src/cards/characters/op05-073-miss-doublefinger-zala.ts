import type { CharacterCard } from "@tcg/op-types";
import { op05MissDoublefingerZala073I18n } from "./op05-073-miss-doublefinger-zala.i18n.ts";

export const op05MissDoublefingerZala073: CharacterCard = {
  id: "OP05-073",
  canonicalId: "OP05-073",
  slug: "miss-doublefinger-zala/op05-073",
  name: "Miss Doublefinger(Zala)",
  printings: [
    {
      id: "OP05-073",
      artId: "OP05-073",
      setCode: "OP05",
      collectorNumber: "073",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-073.jpg",
    },
    {
      id: "OP05-073_p2",
      artId: "OP05-073_p2",
      setCode: "OP05",
      collectorNumber: "073",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-073_p2.jpg",
    },
    {
      id: "OP05-073_p2_BpYvfDX",
      artId: "OP05-073_p2_BpYvfDX",
      setCode: "OP05",
      collectorNumber: "073",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-073.jpg",
    },
    {
      id: "OP05-073_r1",
      artId: "OP05-073_r1",
      setCode: "OP05",
      collectorNumber: "073",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP05-073_r1.jpg",
      label: "Miss Doublefinger(Zala) (Reprint)",
    },
    {
      id: "OP05-073_p3",
      artId: "OP05-073_p3",
      setCode: "OP05",
      collectorNumber: "073",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP05-073_p3.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "UC",
  setId: "OP05",
  cost: 4,
  power: 4000,
  counter: 2000,
  traits: ["Baroque Works"],
  attribute: "slash",
  effect:
    "[On Play] You may trash 1 card from your hand: Add up to 1 DON!! card from your DON!! deck and rest it. [Trigger] DON!! -1 (You may return the specified number of DON!! cards from your field to your DON!! deck.): Play this card.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "addDon",
            count: {
              amount: 1,
              upTo: true,
            },
            state: "rested",
          },
        ],
        optional: true,
      },
      {
        trigger: "trigger",
        costs: [
          {
            cost: "returnDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "playThisCard",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op05MissDoublefingerZala073I18n,
};
