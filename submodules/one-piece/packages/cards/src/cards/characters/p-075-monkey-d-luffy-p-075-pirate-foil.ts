import type { CharacterCard } from "@tcg/op-types";
import { prb02MonkeyDLuffyP075PirateFoil075I18n } from "./p-075-monkey-d-luffy-p-075-pirate-foil.i18n.ts";

export const prb02MonkeyDLuffyP075PirateFoil075: CharacterCard = {
  id: "P-075",
  canonicalId: "P-075",
  slug: "monkey-d-luffy-p-075-pirate-foil",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "P-075",
      artId: "P-075",
      setCode: "P",
      collectorNumber: "075",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-075_r1_BCHumov.jpg",
      label: "Monkey.D.Luffy - P-075 (Pirate Foil)",
    },
    {
      id: "P-075_r1",
      artId: "P-075_r1",
      setCode: "P",
      collectorNumber: "075",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-075_r1.jpg",
    },
    {
      id: "P-075_p1",
      artId: "P-075_p1",
      setCode: "P",
      collectorNumber: "075",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-075_p1.png",
    },
  ],
  cardType: "character",
  color: ["black"],
  rarity: "P",
  setId: "P",
  cost: 7,
  power: 7000,
  traits: ["Supernovas", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[On Play] Give up to 1 rested DON!! card to your Leader or 1 of your Characters.[When Attacking] If you have a Character with a cost of 8 or more on your field, draw 1 card and trash 1 card from your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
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
              amount: 1,
              upTo: true,
            },
            donState: "rested",
          },
        ],
      },
      {
        trigger: "whenAttacking",
        conditions: [
          {
            condition: "hasCard",
            player: "self",
            zone: "character",
            filters: [
              {
                filter: "cost",
                comparison: "gte",
                value: 8,
              },
            ],
          },
        ],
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
        ],
      },
    ],
  },
  i18n: prb02MonkeyDLuffyP075PirateFoil075I18n,
};
