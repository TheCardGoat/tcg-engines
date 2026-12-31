//
// Edge of Dominion (ac-ac7-074) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/edge-of-dominion.generated.ts";

export const EdgeOfDominion = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Cards with Weapons attached get +1/+0.",
      statMod: {
        target: {
          type: "card",
          controller: "any",
          cardTypes: ["clash"],
          hasAttachedWeapon: true,
        },
        attack: 1,
      },
    },
    {
      kind: "triggered",
      text:
        "At the start of each player's turn, that player chooses a Clash " +
        "card they control; it gets Daunting until the start of their next turn.",
      trigger: {
        event: "startOfTurn",
        eachPlayer: true,
      },
      effects: [
        {
          type: "playerChoice",
          controller: "active",
          effects: [
            {
              type: "chooseTarget",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
              },
              prompt: "Choose a Clash card you control; it gets Daunting until your next turn",
              effects: [
                {
                  type: "gainKeyword",
                  target: {
                    type: "card",
                    controller: "friendly",
                    cardTypes: ["clash"],
                    zones: ["clash"],
                    chosen: true,
                  },
                  keyword: "daunting",
                  duration: "startOfGrantedNextTurn",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "When this card leaves play, draw a card.",
      trigger: {
        event: "leavesPlay",
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
