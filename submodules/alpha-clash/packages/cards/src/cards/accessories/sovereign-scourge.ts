import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/sovereign-scourge.generated.ts";

const target = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  attacking: true,
  chosen: true,
} as const;
export const SovereignScourge = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "modifyStats", target, attack: -2, defense: -2, duration: "endOfTurn" },
        {
          type: "conditional",
          condition: { type: "portal", open: true },
          then: [
            {
              type: "selectCards",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["deck"],
                cardTypes: ["action"],
                subtypes: ["clash-buff"],
                excludeKeywords: ["unrivaled"],
              },
              min: 0,
              max: 1,
              then: [
                {
                  type: "tutor",
                  controller: "friendly",
                  target: { type: "selected", zones: ["deck"] },
                  destination: "hand",
                },
              ],
            },
          ],
        },
        { type: "preventClashBuffs", controller: "friendly", duration: "endOfClash" },
      ],
    },
  ],
});
