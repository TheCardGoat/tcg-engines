import type { CharacterCard } from "@tcg/op-types";
import { eb02MonkeyDLuffy061I18n } from "./eb02-061-monkey-d-luffy.i18n.ts";

export const eb02MonkeyDLuffy061: CharacterCard = {
  id: "EB02-061",
  canonicalId: "EB02-061",
  slug: "monkey-d-luffy/eb02-061",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "EB02-061",
      artId: "EB02-061",
      setCode: "EB02",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-061.jpg",
      label: "Monkey.D.Luffy (061)",
    },
    {
      id: "EB02-061_p1",
      artId: "EB02-061_p1",
      setCode: "EB02",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-061_p1.jpg",
      label: "Monkey.D.Luffy (061) (Alternate Art)",
    },
    {
      id: "EB02-061_p2",
      artId: "EB02-061_p2",
      setCode: "EB02",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-061_p2.jpg",
      label: "Monkey.D.Luffy (061) (Manga)",
    },
    {
      id: "EB02-061_r1",
      artId: "EB02-061_r1",
      setCode: "EB02",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-061_r1.jpg",
    },
    {
      id: "EB02-061_r1_87VjsGa",
      artId: "EB02-061_r1_87VjsGa",
      setCode: "EB02",
      collectorNumber: "061",
      rarity: "SEC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB02-061_r1_87VjsGa.jpg",
    },
    {
      id: "EB02-061_p3",
      artId: "EB02-061_p3",
      setCode: "EB02",
      collectorNumber: "061",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB02-061_p3.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "SEC",
  setId: "EB02",
  cost: 6,
  power: 7000,
  traits: ["Water Seven", "Straw Hat Crew"],
  attribute: "strike",

  effect:
    "If your Leader is multicolored and your opponent has 5 or more DON!! cards on their field, this Character gains [Rush].\n[When Attacking] [Once Per Turn] You may return 2 of your active DON!! cards to your DON!! deck: Set this Character as active. Then, add 1 card from the top of your Life cards to your hand.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        costs: [
          {
            cost: "returnDon",
            amount: 2,
            donState: "active",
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
              },
              self: true,
            },
          },
          {
            action: "removeFromLife",
            player: "self",
            count: {
              amount: 1,
            },
            destination: "hand",
            position: "top",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
    permanentEffects: [
      {
        conditions: [
          {
            condition: "leaderMulticolored",
          },
          {
            condition: "donFieldCount",
            player: "opponent",
            comparison: "gte",
            value: 5,
          },
        ],
        actions: [
          {
            action: "grantKeyword",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            keyword: "rush",
            duration: "permanent",
          },
        ],
      },
    ],
  },
  i18n: eb02MonkeyDLuffy061I18n,
};
