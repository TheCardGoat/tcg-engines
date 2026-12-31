import type { CharacterCard } from "@tcg/op-types";
import { st37Igaram009I18n } from "./st37-009-igaram.i18n.ts";

export const st37Igaram009: CharacterCard = {
  id: "ST37-009",
  canonicalId: "ST37-009",
  slug: "igaram/st37-009",
  name: "Igaram",
  printings: [
    {
      id: "ST37-009",
      artId: "ST37-009",
      setCode: "ST37",
      collectorNumber: "009",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-009.png",
    },
    {
      id: "ST37-009_p1",
      artId: "ST37-009_p1",
      setCode: "ST37",
      collectorNumber: "009",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/ST37-009_p1.png",
    },
  ],
  cardType: "character",
  color: ["blue"],
  rarity: "C",
  setId: "ST37",
  cost: 1,
  power: 2000,
  counter: 2000,
  traits: ["Alabasta"],
  attribute: "ranged",
  effect:
    "If your {Alabasta} type Character would be removed from the field by your opponent's effect, you may place this Character at the bottom of the owner's deck instead.",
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
              filter: "trait",
              value: "Alabasta",
              match: "exact",
            },
          ],
        },
        source: "opponentEffect",
        replacementAction: {
          action: "returnToDeck",
          target: {
            player: "self",
            zones: ["character"],
            count: {
              amount: 1,
            },
            self: true,
          },
          position: "bottom",
        },
      },
    ],
  },
  i18n: st37Igaram009I18n,
};
