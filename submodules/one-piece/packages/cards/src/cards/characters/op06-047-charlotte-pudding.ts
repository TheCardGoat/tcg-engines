import type { CharacterCard } from "@tcg/op-types";
import { op06CharlottePudding047I18n } from "./op06-047-charlotte-pudding.i18n.ts";

export const op06CharlottePudding047: CharacterCard = {
  id: "OP06-047",
  canonicalId: "OP06-047",
  slug: "charlotte-pudding/op06-047",
  name: "Charlotte Pudding",
  printings: [
    {
      id: "OP06-047",
      artId: "OP06-047",
      setCode: "OP06",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-047.jpg",
    },
    {
      id: "OP06-047_r1",
      artId: "OP06-047_r1",
      setCode: "OP06",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP06-047_r1.jpg",
    },
    {
      id: "OP06-047_p1",
      artId: "OP06-047_p1",
      setCode: "OP06",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-047_p1.png",
    },
    {
      id: "OP06-047_p2",
      artId: "OP06-047_p2",
      setCode: "OP06",
      collectorNumber: "047",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP06-047_p2.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP06",
  cost: 4,
  power: 4000,
  counter: 1000,
  traits: ["Big Mom Pirates"],
  attribute: "wisdom",
  effect:
    "[On Play] Your opponent returns all cards in their hand to their deck and shuffles their deck. Then, your opponent draws 5 cards.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        actions: [
          {
            action: "redrawHand",
            player: "opponent",
            drawCount: 5,
          },
        ],
      },
    ],
  },
  i18n: op06CharlottePudding047I18n,
};
