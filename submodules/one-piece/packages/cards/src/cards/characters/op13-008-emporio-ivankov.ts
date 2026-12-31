import type { CharacterCard } from "@tcg/op-types";
import { op13EmporioIvankov008I18n } from "./op13-008-emporio-ivankov.i18n.ts";

export const op13EmporioIvankov008: CharacterCard = {
  id: "OP13-008",
  canonicalId: "OP13-008",
  slug: "emporio-ivankov/op13-008",
  name: "Emporio.Ivankov",
  printings: [
    {
      id: "OP13-008",
      artId: "OP13-008",
      setCode: "OP13",
      collectorNumber: "008",
      rarity: "C",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-008_VwdC444.jpg",
    },
    {
      id: "OP13-008_r1",
      artId: "OP13-008_r1",
      setCode: "OP13",
      collectorNumber: "008",
      rarity: "C",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-008_r1.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "C",
  setId: "OP13",
  cost: 2,
  power: 3000,
  counter: 1000,
  traits: ["Revolutionary Army"],
  attribute: "special",
  effect:
    "If your \"Revolutionary Army\" type Character would be K.O.'d by your opponent's effect, you may trash this Character instead.",
  effects: {
    replacementEffects: [
      {
        replacedEvent: "ko",
        target: {
          player: "self",
          zones: ["character"],
          count: {
            amount: 1,
          },
          filters: [
            {
              filter: "trait",
              value: "Revolutionary Army",
              match: "exact",
            },
          ],
        },
        source: "opponentEffect",
        replacementAction: {
          action: "trashThisCard",
        },
      },
    ],
  },
  i18n: op13EmporioIvankov008I18n,
};
