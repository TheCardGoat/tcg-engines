import type { CharacterCard } from "@tcg/op-types";
import { op07TrafalgarLawTr010I18n } from "./st10-010-trafalgar-law-tr.i18n.ts";

export const op07TrafalgarLawTr010: CharacterCard = {
  id: "ST10-010",
  canonicalId: "ST10-010",
  slug: "trafalgar-law-tr",
  name: "Trafalgar Law",
  printings: [
    {
      id: "ST10-010",
      artId: "ST10-010",
      setCode: "ST10",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST10-010_p2.png",
    },
    {
      id: "ST10-010_p4",
      artId: "ST10-010_p4",
      setCode: "ST10",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST10-010_p4.jpg",
      label: "Trafalgar Law (ST10-010) (Alternate Art)",
    },
    {
      id: "ST10-010_p7",
      artId: "ST10-010_p7",
      setCode: "ST10",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/ST10-010_p7.jpg",
    },
    {
      id: "ST10-010_p1",
      artId: "ST10-010_p1",
      setCode: "ST10",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST10-010_p1.png",
    },
    {
      id: "ST10-010_p2",
      artId: "ST10-010_p2",
      setCode: "ST10",
      collectorNumber: "010",
      rarity: "TR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST10-010_p2.png",
    },
    {
      id: "ST10-010_r1",
      artId: "ST10-010_r1",
      setCode: "ST10",
      collectorNumber: "010",
      rarity: "SR",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST10-010_r1.png",
    },
  ],
  cardType: "character",
  color: ["purple"],
  rarity: "SR",
  setId: "ST10",
  cost: 4,
  power: 5000,
  counter: 1000,
  traits: ["Heart Pirates"],
  attribute: "slash",
  effect:
    "[Blocker] (After your opponent declares an attack, you may rest this card to make it the new target of the attack.) [On Play] DON!! −1 (You may return the specified number of DON!! cards from your field to your DON!! deck.): If your opponent has 7 or more cards in their hand, trash 2 cards from your opponent's hand.",
  effects: {
    keywords: ["blocker"],
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "returnDon",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "trashFromHand",
            player: "opponent",
            chosenBy: "self",
            amount: 2,
            condition: {
              condition: "handCount",
              player: "opponent",
              comparison: "gte",
              value: 7,
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op07TrafalgarLawTr010I18n,
};
