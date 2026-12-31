import type { CharacterCard } from "@tcg/op-types";
import { op01KouzukiMomonosuke041I18n } from "./op01-041-kouzuki-momonosuke.i18n.ts";

export const op01KouzukiMomonosuke041: CharacterCard = {
  id: "OP01-041",
  canonicalId: "OP01-041",
  slug: "kouzuki-momonosuke/op01-041",
  name: "Kouzuki Momonosuke",
  printings: [
    {
      id: "OP01-041",
      artId: "OP01-041",
      setCode: "OP01",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-041.jpg",
    },
    {
      id: "OP01-041_p5",
      artId: "OP01-041_p5",
      setCode: "OP01",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-041_p5.jpg",
    },
    {
      id: "OP01-041_p7",
      artId: "OP01-041_p7",
      setCode: "OP01",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-041_p7.jpg",
    },
    {
      id: "OP01-041_r1",
      artId: "OP01-041_r1",
      setCode: "OP01",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-041_r1.jpg",
    },
    {
      id: "OP01-041_p1",
      artId: "OP01-041_p1",
      setCode: "OP01",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-041_p1.png",
    },
    {
      id: "OP01-041_p3",
      artId: "OP01-041_p3",
      setCode: "OP01",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-041_p3.png",
    },
    {
      id: "OP01-041_p4",
      artId: "OP01-041_p4",
      setCode: "OP01",
      collectorNumber: "041",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-041_p4.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "OP01",
  cost: 1,
  power: 0,
  counter: 1000,
  traits: ["Land of Wano", "Kouzuki Clan"],
  attribute: "slash",
  effect:
    '[Activate:Main] (1) (You may rest the specified number of DON!! cards in your cost area) You may rest this Character: Look at 5 cards from the top of your deck; reveal up to 1 "Land of Wano" type card and add it to your hand. Then, place the rest at the bottom of your deck in any order.  This card has been officially errata\'d.',
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restDon",
            amount: 1,
          },
          {
            cost: "restThisCard",
          },
        ],
        actions: [
          {
            action: "search",
            lookCount: 5,
            source: {
              player: "self",
              zone: "deck",
            },
            revealCount: {
              amount: 1,
              upTo: true,
            },
            revealFilters: [
              {
                filter: "trait",
                value: "Land of Wano",
                match: "exact",
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op01KouzukiMomonosuke041I18n,
};
