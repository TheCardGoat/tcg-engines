import type { CharacterCard } from "@tcg/op-types";
import { op10Sabo049I18n } from "./op10-049-sabo.i18n.ts";

export const op10Sabo049: CharacterCard = {
  id: "OP10-049",
  canonicalId: "OP10-049",
  slug: "sabo/op10-049",
  name: "Sabo",
  printings: [
    {
      id: "OP10-049",
      artId: "OP10-049",
      setCode: "OP10",
      collectorNumber: "049",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP10-049.jpg",
    },
    {
      id: "OP10-049_p1",
      artId: "OP10-049_p1",
      setCode: "OP10",
      collectorNumber: "049",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP10-049_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "R",
  setId: "OP10",
  cost: 4,
  power: 5000,
  counter: 2000,
  traits: ["Dressrosa", "Revolutionary Army"],
  attribute: "special",
  effect:
    "If your Character with a base cost of 7 or less other than [Sabo] would be removed from the field by your opponent's effect, you may return this Character to the owner's hand instead.",
  effects: {
    replacementEffects: [
      {
        replacedEvent: "removeFromField",
        target: {
          player: "self",
          zones: ["character"],
          count: {
            amount: 1,
          },
          filters: [
            {
              filter: "excludeName",
              value: "Sabo",
            },
            {
              filter: "baseCost",
              comparison: "lte",
              value: 7,
            },
          ],
        },
        source: "opponentEffect",
        replacementAction: {
          action: "returnToHand",
          target: {
            player: "self",
            zones: ["character"],
            count: {
              amount: 1,
            },
            self: true,
          },
        },
      },
    ],
  },
  i18n: op10Sabo049I18n,
};
