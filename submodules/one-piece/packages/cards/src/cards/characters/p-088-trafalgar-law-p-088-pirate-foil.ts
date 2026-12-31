import type { CharacterCard } from "@tcg/op-types";
import { prb02TrafalgarLawP088PirateFoil088I18n } from "./p-088-trafalgar-law-p-088-pirate-foil.i18n.ts";

export const prb02TrafalgarLawP088PirateFoil088: CharacterCard = {
  id: "P-088",
  canonicalId: "P-088",
  slug: "trafalgar-law-p-088-pirate-foil",
  name: "Trafalgar Law",
  printings: [
    {
      id: "P-088",
      artId: "P-088",
      setCode: "P",
      collectorNumber: "088",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-088_p3.jpg",
      label: "Trafalgar Law - P-088 (Pirate Foil)",
    },
    {
      id: "P-088_r1",
      artId: "P-088_r1",
      setCode: "P",
      collectorNumber: "088",
      rarity: "P",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/P-088_r1.jpg",
      label: "Trafalgar Law - P-088 (Reprint)",
    },
    {
      id: "P-088_p3",
      artId: "P-088_p3",
      setCode: "P",
      collectorNumber: "088",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-088_p3.png",
    },
    {
      id: "P-088_r2",
      artId: "P-088_r2",
      setCode: "P",
      collectorNumber: "088",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-088_r2.png",
    },
  ],
  cardType: "character",
  color: ["yellow"],
  rarity: "P",
  setId: "P",
  cost: 4,
  power: 5000,
  counter: 2000,
  trigger:
    'If your Leader has the "Supernovas" type and you and your opponent have a total of 5 or less Life cards, play this card.',
  traits: ["Supernovas", "Heart Pirates"],
  attribute: "slash",
  effect:
    '[Trigger] If your Leader has the "Supernovas" type and you and your opponent have a total of 5 or less Life cards, play this card.',
  effects: {
    effects: [
      {
        trigger: "trigger",
        conditions: [
          {
            condition: "compound",
            operator: "and",
            conditions: [
              {
                condition: "leaderTrait",
                trait: "Supernovas",
                match: "exact",
              },
              {
                condition: "totalLifeCount",
                comparison: "lte",
                value: 5,
              },
            ],
          },
        ],
        actions: [
          {
            action: "playThisCard",
          },
        ],
      },
    ],
  },
  i18n: prb02TrafalgarLawP088PirateFoil088I18n,
};
