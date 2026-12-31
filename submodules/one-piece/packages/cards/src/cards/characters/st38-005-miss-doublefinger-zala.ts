import type { CharacterCard } from "@tcg/op-types";
import { st38MissDoublefingerZala005I18n } from "./st38-005-miss-doublefinger-zala.i18n.ts";

export const st38MissDoublefingerZala005: CharacterCard = {
  id: "ST38-005",
  canonicalId: "ST38-005",
  slug: "miss-doublefinger-zala/st38-005",
  name: "Miss Doublefinger(Zala)",
  printings: [
    {
      id: "ST38-005",
      artId: "ST38-005",
      setCode: "ST38",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-005.png",
    },
    {
      id: "ST38-005_p1",
      artId: "ST38-005_p1",
      setCode: "ST38",
      collectorNumber: "005",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST38-005_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST38",
  cost: 4,
  power: 6000,
  traits: ["Baroque Works"],
  attribute: "slash",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.)\n[On Play]/[On K.O.] Look at 3 cards from the top of your deck and place them at the top or bottom of the deck in any order. Then, draw 1 card and trash 1 card from your hand.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "rearrangeDeck",
            player: "self",
            count: 3,
            position: "topOrBottom",
          },
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
        ],
      },
      {
        trigger: "onKo",
        actions: [
          {
            action: "rearrangeDeck",
            player: "self",
            count: 3,
            position: "topOrBottom",
          },
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
        ],
      },
    ],
  },
  i18n: st38MissDoublefingerZala005I18n,
};
