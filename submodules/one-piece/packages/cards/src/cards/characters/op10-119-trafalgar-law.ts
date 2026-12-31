import type { CharacterCard } from "@tcg/op-types";
import { op10TrafalgarLaw119I18n } from "./op10-119-trafalgar-law.i18n.ts";

export const op10TrafalgarLaw119: CharacterCard = {
  id: "OP10-119",
  canonicalId: "OP10-119",
  slug: "trafalgar-law/op10-119",
  name: "Trafalgar Law",
  printings: [
    {
      id: "OP10-119",
      artId: "OP10-119",
      setCode: "OP10",
      collectorNumber: "119",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-119.jpg",
    },
    {
      id: "OP10-119_p1",
      artId: "OP10-119_p1",
      setCode: "OP10",
      collectorNumber: "119",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-119_p1.jpg",
    },
    {
      id: "OP10-119_p2",
      artId: "OP10-119_p2",
      setCode: "OP10",
      collectorNumber: "119",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-119_p2.jpg",
    },
    {
      id: "OP10-119_r1",
      artId: "OP10-119_r1",
      setCode: "OP10",
      collectorNumber: "119",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-119_r1.jpg",
    },
    {
      id: "OP10-119_p3",
      artId: "OP10-119_p3",
      setCode: "OP10",
      collectorNumber: "119",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-119_p3.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "SEC",
  setId: "OP10",
  cost: 7,
  power: 9000,
  traits: ["Dressrosa", "Supernovas", "Heart Pirates"],
  attribute: "slash",

  effect:
    '[On Play] Reveal up to 1 "Supernovas" type Character card from your hand and add it to the top of your Life cards face-down. Then, give up to 1 rested DON!! card to 1 of your "Supernovas" type Leader.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "revealFromHand",
            player: "self",
            amount: 1,
            upTo: true,
            filters: [
              {
                filter: "trait",
                value: "Supernovas",
                match: "exact",
              },
              {
                filter: "cardCategory",
                value: "character",
              },
            ],
            thenActions: [
              {
                action: "addToLife",
                target: {
                  player: "self",
                  zones: ["hand"],
                  count: {
                    amount: 1,
                    upTo: true,
                  },
                  filters: [
                    {
                      filter: "trait",
                      value: "Supernovas",
                      match: "exact",
                    },
                    {
                      filter: "cardCategory",
                      value: "character",
                    },
                  ],
                },
                position: "top",
                previousActionTargets: true,
              },
            ],
          },
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
              },
              filters: [
                {
                  filter: "trait",
                  value: "Supernovas",
                  match: "exact",
                },
              ],
            },
            count: {
              amount: 1,
              upTo: true,
            },
            donState: "rested",
          },
        ],
      },
    ],
  },
  i18n: op10TrafalgarLaw119I18n,
};
