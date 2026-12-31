import type { CharacterCard } from "@tcg/op-types";
import { op01Usopp004I18n } from "./op01-004-usopp.i18n.ts";

export const op01Usopp004: CharacterCard = {
  id: "OP01-004",
  canonicalId: "OP01-004",
  slug: "usopp/op01-004",
  name: "Usopp",
  printings: [
    {
      id: "OP01-004",
      artId: "OP01-004",
      setCode: "OP01",
      collectorNumber: "004",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP01-004.jpg",
    },
    {
      id: "OP01-004_p1",
      artId: "OP01-004_p1",
      setCode: "OP01",
      collectorNumber: "004",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP01-004_p1.png",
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
  attribute: "ranged",
  effect:
    "[DON!! x1] [Your Turn] [Once Per Turn] Draw 1 card when your opponent activates an Event.",
  effects: {
    effects: [
      {
        trigger: "whenOpponentActivatesEvent",
        conditions: [
          {
            condition: "donAttached",
            amount: 1,
          },
          {
            condition: "turn",
            value: "your",
          },
        ],
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 1,
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op01Usopp004I18n,
};
