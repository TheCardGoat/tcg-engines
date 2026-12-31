import type { EventCard } from "@tcg/op-types";
import { op14eb04IceTime028I18n } from "./eb04-028-ice-time.i18n.ts";

export const op14eb04IceTime028: EventCard = {
  id: "EB04-028",
  canonicalId: "EB04-028",
  slug: "ice-time",
  name: "Ice Time",
  printings: [
    {
      id: "EB04-028",
      artId: "EB04-028",
      setCode: "EB04",
      collectorNumber: "028",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/EB04-028_yJSWMQc.jpg",
    },
    {
      id: "EB04-028_p1",
      artId: "EB04-028_p1",
      setCode: "EB04",
      collectorNumber: "028",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB04-028_p1.png",
    },
    {
      id: "EB04-028_p2",
      artId: "EB04-028_p2",
      setCode: "EB04",
      collectorNumber: "028",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/EB04-028_p2.png",
    },
  ],
  cardType: "event",
  color: ["blue"],
  rarity: "R",
  setId: "EB04",
  cost: 5,
  traits: ["Navy"],
  effect:
    "[Main] You may trash 1 card from your hand: If your Leader has the {Navy} type, up to 2 of your opponent's Characters with 10000 power or less cannot attack until the end of your opponent's next End Phase.",
  effects: {
    effects: [
      {
        trigger: "main",
        costs: [
          {
            cost: "trashFromHand",
            amount: 1,
          },
        ],
        actions: [
          {
            action: "cannotAttack",
            target: {
              player: "opponent",
              zones: ["character"],
              count: {
                amount: 2,
                upTo: true,
              },
              filters: [
                {
                  filter: "power",
                  comparison: "lte",
                  value: 10000,
                },
              ],
            },
            duration: "untilEndOfOpponentNextEndPhase",
            condition: {
              condition: "leaderTrait",
              trait: "Navy",
              match: "exact",
            },
          },
        ],
        optional: true,
      },
    ],
  },
  i18n: op14eb04IceTime028I18n,
};
