import type { CharacterCard } from "@tcg/op-types";
import { op07TrafalgarLaw047I18n } from "./op07-047-trafalgar-law.i18n.ts";

export const op07TrafalgarLaw047: CharacterCard = {
  id: "OP07-047",
  canonicalId: "OP07-047",
  slug: "trafalgar-law/op07-047",
  name: "Trafalgar Law",
  printings: [
    {
      id: "OP07-047",
      artId: "OP07-047",
      setCode: "OP07",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-047.jpg",
    },
    {
      id: "OP07-047_p1",
      artId: "OP07-047_p1",
      setCode: "OP07",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP07-047_p1.jpg",
    },
    {
      id: "OP07-047_p2",
      artId: "OP07-047_p2",
      setCode: "OP07",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-047_p2.png",
    },
    {
      id: "OP07-047_p3",
      artId: "OP07-047_p3",
      setCode: "OP07",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-047_p3.png",
    },
    {
      id: "OP07-047_p4",
      artId: "OP07-047_p4",
      setCode: "OP07",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-047_p4.png",
    },
    {
      id: "OP07-047_p5",
      artId: "OP07-047_p5",
      setCode: "OP07",
      collectorNumber: "047",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP07-047_p5.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP07",
  cost: 4,
  power: 4000,
  counter: 2000,
  traits: ["The Seven Warlords of the Sea", "Heart Pirates"],
  attribute: "slash",
  effect:
    "[Activate: Main] You may return this Character to the owner's hand: If your opponent has 6 or more cards in their hand, your opponent places 1 card from their hand at the bottom of their deck.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "returnThisToHand",
          },
        ],
        actions: [
          {
            action: "returnToDeck",
            target: {
              player: "opponent",
              zones: ["hand"],
              count: {
                amount: 1,
              },
              chosenBy: "opponent",
            },
            position: "bottom",
            condition: {
              condition: "handCount",
              player: "opponent",
              comparison: "gte",
              value: 6,
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op07TrafalgarLaw047I18n,
};
