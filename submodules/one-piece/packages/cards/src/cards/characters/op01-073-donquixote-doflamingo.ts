import type { CharacterCard } from "@tcg/op-types";
import { op01DonquixoteDoflamingo073I18n } from "./op01-073-donquixote-doflamingo.i18n.ts";

export const op01DonquixoteDoflamingo073: CharacterCard = {
  id: "OP01-073",
  canonicalId: "OP01-073",
  slug: "donquixote-doflamingo/op01-073",
  name: "Donquixote Doflamingo",
  printings: [
    {
      id: "OP01-073",
      artId: "OP01-073",
      setCode: "OP01",
      collectorNumber: "073",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-073.jpg",
    },
    {
      id: "OP01-073_p1",
      artId: "OP01-073_p1",
      setCode: "OP01",
      collectorNumber: "073",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-073_p1.jpg",
    },
    {
      id: "OP01-073_p2",
      artId: "OP01-073_p2",
      setCode: "OP01",
      collectorNumber: "073",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-073_p2.jpg",
    },
    {
      id: "OP01-073_r1",
      artId: "OP01-073_r1",
      setCode: "OP01",
      collectorNumber: "073",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-073_r1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP01",
  cost: 3,
  power: 4000,
  counter: 1000,
  traits: ["The Seven Warlords of the Sea", "Donquixote Pirates"],
  attribute: "special",

  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.) [On Play] Look at 5 cards from the top of your deck and place them at the top or bottom of the deck in any order.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "rearrangeDeck",
            player: "self",
            count: 5,
            position: "topOrBottom",
          },
        ],
      },
    ],
  },
  i18n: op01DonquixoteDoflamingo073I18n,
};
