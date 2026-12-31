import type { CharacterCard } from "@tcg/op-types";
import { op02BoaHancock059I18n } from "./op02-059-boa-hancock.i18n.ts";

export const op02BoaHancock059: CharacterCard = {
  id: "OP02-059",
  canonicalId: "OP02-059",
  slug: "boa-hancock/op02-059",
  name: "Boa Hancock",
  printings: [
    {
      id: "OP02-059",
      artId: "OP02-059",
      setCode: "OP02",
      collectorNumber: "059",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-059.jpg",
    },
    {
      id: "OP02-059_p1",
      artId: "OP02-059_p1",
      setCode: "OP02",
      collectorNumber: "059",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP02-059_p1.jpg",
    },
    {
      id: "OP02-059_p2",
      artId: "OP02-059_p2",
      setCode: "OP02",
      collectorNumber: "059",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP02-059_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "UC",
  setId: "OP02",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Impel Down", "The Seven Warlords of the Sea", "Kuja Pirates"],
  attribute: "special",
  effect:
    "[When Attacking] Draw 1 card and trash 1 card from your hand. Then, trash up to 3 cards from your hand.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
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
          {
            action: "trashFromHand",
            player: "self",
            amount: 3,
            upTo: true,
          },
        ],
      },
    ],
  },
  i18n: op02BoaHancock059I18n,
};
