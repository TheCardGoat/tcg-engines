import type { CharacterCard } from "@tcg/op-types";
import { op14eb04Tashigi029I18n } from "./op14-029-tashigi.i18n.ts";

export const op14eb04Tashigi029: CharacterCard = {
  id: "OP14-029",
  canonicalId: "OP14-029",
  slug: "tashigi/op14-029",
  name: "Tashigi",
  printings: [
    {
      id: "OP14-029",
      artId: "OP14-029",
      setCode: "OP14",
      collectorNumber: "029",
      rarity: "R",
      imageUrl: "https://www.optcgapi.com/media/static/Card_Images/OP14-029_MfInjhQ.jpg",
    },
    {
      id: "OP14-029_p1",
      artId: "OP14-029_p1",
      setCode: "OP14",
      collectorNumber: "029",
      rarity: "SP",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-029_p1.png",
    },
    {
      id: "OP14-029_p2",
      artId: "OP14-029_p2",
      setCode: "OP14",
      collectorNumber: "029",
      rarity: "R",
      imageUrl: "https://en.onepiece-cardgame.com/images/cardlist/card/OP14-029_p2.png",
    },
  ],
  cardType: "character",
  color: ["green"],
  rarity: "R",
  setId: "OP14",
  cost: 5,
  power: 6000,
  counter: 1000,
  traits: ["Navy"],
  attribute: "slash",
  effect:
    "[Opponent's Turn] If this Character would be removed from the field by your opponent's effect, you may rest 1 of your cards instead.\n[Activate: Main] [Once Per Turn] You may rest 2 of your cards: This Character gains +2000 power until the end of your opponent's next End Phase.",
  effects: {
    effects: [
      {
        trigger: "activateMain",
        costs: [
          {
            cost: "restCards",
            amount: 2,
          },
        ],
        actions: [
          {
            action: "modifyPower",
            target: {
              player: "self",
              zones: ["character"],
              count: {
                amount: 1,
              },
              self: true,
            },
            value: 2000,
            duration: "untilEndOfOpponentNextEndPhase",
          },
        ],
        optional: true,
        oncePerTurn: true,
      },
    ],
    replacementEffects: [
      {
        replacedEvent: "removeFromField",
        source: "opponentEffect",
        eventFilter: { targetSelf: true },
        replacementAction: {
          action: "rest",
          target: {
            player: "self",
            zones: ["leader", "character", "stage", "costArea"],
            count: {
              amount: 1,
            },
          },
        },
        conditions: [
          {
            condition: "turn",
            value: "opponent",
          },
        ],
      },
    ],
  },
  i18n: op14eb04Tashigi029I18n,
};
