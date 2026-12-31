import type { CharacterCard } from "@tcg/op-types";
import { pMonkeyDLuffy154I18n } from "./p-154-monkey-d-luffy.i18n.ts";

export const pMonkeyDLuffy154: CharacterCard = {
  id: "P-154",
  canonicalId: "P-154",
  slug: "monkey-d-luffy/p-154",
  name: "Monkey.D.Luffy",
  printings: [
    {
      id: "P-154",
      artId: "P-154",
      setCode: "P",
      collectorNumber: "154",
      rarity: "P",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/P-154.png",
    },
  ],
  cardType: "character",
  color: ["red"],
  rarity: "P",
  setId: "P",
  cost: 6,
  power: 8000,
  traits: ["Straw Hat Crew"],
  attribute: "strike",
  effect:
    "[On Play] You may rest 3 of your DON!! cards: If your Leader is [Portgas.D.Ace], play up to 1 [Portgas.D.Ace] with 8000 power or less from your hand.",
  effects: {
    effects: [
      {
        trigger: "onPlay",
        costs: [
          {
            cost: "restDon",
            amount: 3,
          },
        ],
        actions: [
          {
            action: "play",
            source: {
              player: "self",
              zone: "hand",
            },
            count: {
              amount: 1,
              upTo: true,
            },
            filters: [
              {
                filter: "power",
                comparison: "lte",
                value: 8000,
              },
              {
                filter: "name",
                value: "Portgas.D.Ace",
              },
            ],
            condition: {
              condition: "leaderName",
              name: "Portgas.D.Ace",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: pMonkeyDLuffy154I18n,
};
