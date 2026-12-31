import type { CharacterCard } from "@tcg/op-types";
import { op12BoaHancock014I18n } from "./op12-014-boa-hancock.i18n.ts";

export const op12BoaHancock014: CharacterCard = {
  id: "OP12-014",
  canonicalId: "OP12-014",
  slug: "boa-hancock/op12-014",
  name: "Boa Hancock",
  printings: [
    {
      id: "OP12-014",
      artId: "OP12-014",
      setCode: "OP12",
      collectorNumber: "014",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-014_ywIWdT8.jpg",
    },
    {
      id: "OP12-014_p1",
      artId: "OP12-014_p1",
      setCode: "OP12",
      collectorNumber: "014",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP12-014_p1_HF9JYuR.jpg",
    },
    {
      id: "OP12-014_p2",
      artId: "OP12-014_p2",
      setCode: "OP12",
      collectorNumber: "014",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP12-014_p2.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "SR",
  setId: "OP12",
  cost: 2,
  power: 3000,
  traits: ["The Seven Warlords of the Sea", "Kuja Pirates"],
  attribute: "special",
  effect:
    "[On Play] Look at 5 cards from the top of your deck; reveal up to 1 [Monkey.D.Luffy] or red Event and add it to your hand. Then, place the rest at the bottom of your deck in any order.\n[Activate: Main] You may trash this Character: Give up to 2 rested DON!! cards to your Leader or 1 of your Characters.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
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
                filter: "anyOf",
                filters: [
                  {
                    filter: "name",
                    value: "Monkey.D.Luffy",
                  },
                  {
                    filter: "allOf",
                    filters: [
                      {
                        filter: "color",
                        value: "red",
                      },
                      {
                        filter: "cardCategory",
                        value: "event",
                      },
                    ],
                  },
                ],
              },
            ],
            revealDestination: "hand",
            remainderPosition: "bottom",
          },
        ],
      },
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "trashThisCard",
          },
        ],
        actions: [
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader", "character"],
              count: {
                amount: 1,
              },
            },
            count: {
              amount: 2,
              upTo: true,
            },
            donState: "rested",
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op12BoaHancock014I18n,
};
