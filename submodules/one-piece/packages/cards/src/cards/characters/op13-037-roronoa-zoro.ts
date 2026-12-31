import type { CharacterCard } from "@tcg/op-types";
import { op13RoronoaZoro037I18n } from "./op13-037-roronoa-zoro.i18n.ts";

export const op13RoronoaZoro037: CharacterCard = {
  id: "OP13-037",
  canonicalId: "OP13-037",
  slug: "roronoa-zoro/op13-037",
  name: "Roronoa Zoro",
  printings: [
    {
      id: "OP13-037",
      artId: "OP13-037",
      setCode: "OP13",
      collectorNumber: "037",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-037_K98Ufjr.jpg",
    },
    {
      id: "OP13-037_p1",
      artId: "OP13-037_p1",
      setCode: "OP13",
      collectorNumber: "037",
      rarity: "TR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-037_p1.png",
    },
    {
      id: "OP13-037_p2",
      artId: "OP13-037_p2",
      setCode: "OP13",
      collectorNumber: "037",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-037_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "OP13",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["FILM", "Supernovas", "Straw Hat Crew"],
  attribute: "slash",
  effect:
    '[On Play] If your Leader has the "FILM" or "Straw Hat Crew" type, set up to 2 of your DON!! cards as active.\n[End of Your Turn] Set this Character as active.',
  effects: {
    effects: [
      {
        trigger: "onPlay",
        conditions: [
          {
            condition: "compound",
            operator: "or",
            conditions: [
              {
                condition: "leaderTrait",
                trait: "FILM",
                match: "exact",
              },
              {
                condition: "leaderTrait",
                trait: "Straw Hat Crew",
                match: "exact",
              },
            ],
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["costArea"],
              count: {
                amount: 2,
                upTo: true,
              },
            },
          },
        ],
      },
      {
        trigger: "endOfYourTurn",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
          },
        ],
      },
    ],
  },
  i18n: op13RoronoaZoro037I18n,
};
