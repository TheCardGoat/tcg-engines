import type { CharacterCard } from "@tcg/op-types";
import { eb05VinsmokeReiju031I18n } from "./eb05-031-vinsmoke-reiju.i18n.ts";

export const eb05VinsmokeReiju031: CharacterCard = {
  id: "EB05-031",
  canonicalId: "EB05-031",
  slug: "vinsmoke-reiju/eb05-031",
  name: "Vinsmoke Reiju",
  printings: [
    {
      id: "EB05-031",
      artId: "EB05-031",
      setCode: "EB05",
      collectorNumber: "031",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-031.png",
    },
    {
      id: "EB05-031_p1",
      artId: "EB05-031_p1",
      setCode: "EB05",
      collectorNumber: "031",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB05-031_p1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "R",
  setId: "EB05",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["The Vinsmoke Family", "GERMA 66"],
  attribute: "special",
  effect:
    "[On Play] DON!! −1: If your Leader has the {The Vinsmoke Family} type, trash 10 cards from the top of your deck.\n[Activate: Main] You may trash this Character: If your opponent has a Character with 8000 base power or more, add up to 4 DON!! cards as active from your DON!! deck.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "trashFromDeck",
            player: "self",
            amount: 10,
            condition: {
              condition: "leaderTrait",
              trait: "The Vinsmoke Family",
              match: "exact",
            },
          },
        ],
        optional: true,
      },
      {
        trigger: "activateMain",
        optional: true,
        costs: [
          {
            cost: "trashThisCard",
          },
        ],
        actions: [
          {
            action: "addDon",
            count: {
              amount: 4,
              upTo: true,
            },
            state: "active",
            condition: {
              condition: "hasCard",
              player: "opponent",
              zone: "character",
              filters: [
                {
                  filter: "basePower",
                  comparison: "gte",
                  value: 8000,
                },
              ],
            },
          },
        ],
      },
    ],
  },
  i18n: eb05VinsmokeReiju031I18n,
};
