import type { CharacterCard } from "@tcg/op-types";
import { eb03UtaManga061I18n } from "./eb03-061-uta-manga.i18n.ts";

export const eb03UtaManga061: CharacterCard = {
  id: "EB03-061",
  canonicalId: "EB03-061",
  slug: "uta-manga",
  name: "Uta",
  printings: [
    {
      id: "EB03-061",
      artId: "EB03-061",
      setCode: "EB03",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB03-061_HLTqyf1.jpg",
      label: "Uta (061)",
    },
    {
      id: "EB03-061_p1",
      artId: "EB03-061_p1",
      setCode: "EB03",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB03-061_p1_6QpKAbT.jpg",
      label: "Uta (061) (Alternate Art)",
    },
    {
      id: "EB03-061_p2",
      artId: "EB03-061_p2",
      setCode: "EB03",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB03-061_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "SEC",
  setId: "EB03",
  cost: 7,
  power: 8000,
  traits: ["FILM"],
  attribute: "special",
  effect:
    "[Activate: Main] [Once Per Turn] Set up to 1 of your DON!! cards as active. Then, rest up to 1 of your opponent's DON!! cards or Characters with a cost of 4 or less.[End of Your Turn] You may rest 1 of your DON!! cards: Set up to 1 of your {FILM} type Characters as active.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["costArea"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
          },
          {
            action: "rest",
            target: {
              player: "opponent",
              zones: ["costArea", "character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "cost",
                  comparison: "lte",
                  value: 4,
                },
              ],
            },
          },
        ],
        oncePerTurn: true,
      },
      {
        trigger: "endOfYourTurn",
        costs: [
          {
            cost: "restDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "setActive",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "trait",
                  value: "FILM",
                  match: "exact",
                },
              ],
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: eb03UtaManga061I18n,
};
