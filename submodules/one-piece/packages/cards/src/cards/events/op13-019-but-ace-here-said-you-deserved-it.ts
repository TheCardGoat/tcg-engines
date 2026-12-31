import type { EventCard } from "@tcg/op-types";
import { op13ButAceHereSaidYouDeservedIt019I18n } from "./op13-019-but-ace-here-said-you-deserved-it.i18n.ts";

export const op13ButAceHereSaidYouDeservedIt019: EventCard = {
  id: "OP13-019",
  canonicalId: "OP13-019",
  slug: "but-ace-here-said-you-deserved-it",
  name: "But Ace Here Said You Deserved It!!",
  printings: [
    {
      id: "OP13-019",
      artId: "OP13-019",
      setCode: "OP13",
      collectorNumber: "019",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP13-019_BJl9obT.jpg",
    },
    {
      id: "OP13-019_p2",
      artId: "OP13-019_p2",
      setCode: "OP13",
      collectorNumber: "019",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP13-019_p2.png",
    },
  ],
  cardType: "event",
  color: ["red"],
  rarity: "R",
  setId: "OP13",
  cost: 1,
  traits: ["Dressrosa", "Revolutionary Army"],
  effect:
    "[Main] You may rest 4 of your DON!! cards: Give up to 1 of your opponent's Characters −3000 power during this turn. Then, K.O. up to 1 of your opponent's Characters with 3000 power or less.\n[Counter] Your Leader gains +3000 power during this battle.",
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [{ cost: "restDon", amount: 4 }],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
            },
            value: -3000,
            duration: "thisTurn",
          },
          {
            action: "ko",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 1,
                upTo: true,
              },
              filters: [
                {
                  filter: "power",
                  comparison: "lte",
                  value: 3000,
                },
              ],
            },
          },
        ],
        optional: true,
      },
      {
        trigger: "counter",
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["leader"],
              count: {
                amount: 1,
              },
            },
            value: 3000,
            duration: "thisBattle",
          },
        ],
      },
    ],
  },
  i18n: op13ButAceHereSaidYouDeservedIt019I18n,
};
