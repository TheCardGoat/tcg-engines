import type { CharacterCard } from "@tcg/op-types";
import { op10Cavendish045I18n } from "./op10-045-cavendish.i18n.ts";

export const op10Cavendish045: CharacterCard = {
  id: "OP10-045",
  canonicalId: "OP10-045",
  slug: "cavendish/op10-045",
  name: "Cavendish",
  printings: [
    {
      id: "OP10-045",
      artId: "OP10-045",
      setCode: "OP10",
      collectorNumber: "045",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-045.jpg",
    },
    {
      id: "OP10-045_p1",
      artId: "OP10-045_p1",
      setCode: "OP10",
      collectorNumber: "045",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-045_p1.jpg",
    },
    {
      id: "OP10-045_p2",
      artId: "OP10-045_p2",
      setCode: "OP10",
      collectorNumber: "045",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-045_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP10",
  cost: 4,
  power: 6000,
  traits: ["Dressrosa", "Beautiful Pirates"],
  attribute: "slash",
  effect: "[When Attacking] [Once Per Turn] Draw 2 cards and trash 1 card from your hand.",
  effects: {
    effects: [
      {
        trigger: "whenAttacking",
        actions: [
          {
            action: "draw",
            player: "self",
            amount: 2,
          },
          {
            action: "trashFromHand",
            player: "self",
            amount: 1,
          },
        ],
        oncePerTurn: true,
      },
    ],
  },
  i18n: op10Cavendish045I18n,
};
