import type { AcAbility } from "@tcg/alpha-clash-types";
const accessoryTrigger = (event: "cardPlayed" | "cardSet"): AcAbility => ({
  kind: "triggered",
  text: "The first non-Relic Accessory played or set on your turn gives your Earth Clash cards +1/+1 until your next turn.",
  trigger: { event, firstNonRelicAccessoryThisTurn: true },
  observer: { controller: "friendly", cardTypes: ["accessory"], excludeSubtypes: ["relic"] },
  condition: { type: "activeTurn", owner: "friendly" },
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["clash"],
        cardTypes: ["clash"],
        planets: ["Earth"],
      },
      attack: 1,
      defense: 1,
      duration: "startOfGrantedNextTurn",
    },
  ],
});
export const reconnaissanceAgent = {
  keywords: ["exclusive"],
  abilities: [
    accessoryTrigger("cardPlayed"),
    accessoryTrigger("cardSet"),
    {
      kind: "triggered",
      text: "Whenever you activate a non-Ambush Trap, draw a card.",
      trigger: { event: "trapActivated" },
      observer: {
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["trap"],
        excludeKeywords: ["ambush"],
      },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
} as const;
