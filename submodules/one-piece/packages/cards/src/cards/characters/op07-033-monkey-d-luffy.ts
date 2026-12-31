import type { CharacterCard } from "@tcg/op-types";
import { op07MonkeyDLuffy033I18n } from "./op07-033-monkey-d-luffy.i18n.ts";

export const op07MonkeyDLuffy033: CharacterCard = {
  id: "OP07-033",
  canonicalId: "OP07-033",
  slug: "monkey-d-luffy/op07-033",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "OP07-033",
      artId: "OP07-033",
      setCode: "OP07",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-033.jpg",
    },
    {
      id: "OP07-033_r1",
      artId: "OP07-033_r1",
      setCode: "OP07",
      collectorNumber: "033",
      rarity: "UC",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-033_r1.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "UC",
  setId: "OP07",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Supernovas", "Straw Hat Crew"],
  attribute: "strike",
  effect:
    "If you have 3 or more Characters, your Characters with a cost of 3 or less other than [Monkey.D.Luffy] cannot be K.O.'d by your opponent's effects.",
  effects: {
    permanentEffects: [
      {
        conditions: [
          {
            condition: "zoneCount",
            player: "self",
            zone: "character",
            comparison: "gte",
            value: 3,
          },
        ],
        actions: [
          {
            action: "cannotBeKod",
            target: {
              player: "self",
              zones: ["character"],
              count: { amount: "all" },
              filters: [
                { filter: "excludeName", value: "Monkey.D.Luffy" },
                { filter: "cost", comparison: "lte", value: 3 },
              ],
            },
            duration: "permanent",
            restriction: "byEffect",
            byPlayer: "opponent",
          },
        ],
      },
    ],
  },
  i18n: op07MonkeyDLuffy033I18n,
};
