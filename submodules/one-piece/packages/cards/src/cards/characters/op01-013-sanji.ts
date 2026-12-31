import type { CharacterCard } from "@tcg/op-types";
import { op01Sanji013I18n } from "./op01-013-sanji.i18n.ts";

export const op01Sanji013: CharacterCard = {
  id: "OP01-013",
  canonicalId: "OP01-013",
  slug: "sanji/op01-013",
  name: "Sanji",
  printings: [
    {
      id: "OP01-013",
      artId: "OP01-013",
      setCode: "OP01",
      collectorNumber: "013",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-013.jpg",
    },
    {
      id: "OP01-013_p1",
      artId: "OP01-013_p1",
      setCode: "OP01",
      collectorNumber: "013",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-013_p1.jpg",
    },
    {
      id: "OP01-013_p2",
      artId: "OP01-013_p2",
      setCode: "OP01",
      collectorNumber: "013",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-013_p2.png",
    },
    {
      id: "OP01-013_p3",
      artId: "OP01-013_p3",
      setCode: "OP01",
      collectorNumber: "013",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-013_p3.png",
    },
    {
      id: "OP01-013_p4",
      artId: "OP01-013_p4",
      setCode: "OP01",
      collectorNumber: "013",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-013_p4.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "R",
  setId: "OP01",
  cost: 2,
  power: 3000,
  counter: 2000,
  traits: ["Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[Activate:Main] [Once Per Turn] You may add 1 card from the top of your Life cards to your hand: This Character gains +2000 power during this turn. Then, give this Character up to 2 rested DON!! cards.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "addLifeToHand",
            amount: 1,
            position: "top",
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 2000,
            duration: "thisTurn",
          },
          {
            action: "giveDon",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            count: {
              amount: 2,
              upTo: true,
            },
            donState: "rested",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
  },
  i18n: op01Sanji013I18n,
};
