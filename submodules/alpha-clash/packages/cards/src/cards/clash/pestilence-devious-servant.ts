//
// Pestilence, Devious Servant (ac-ac2-031) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-devious-servant.generated.ts";

export const PestilenceDeviousServant = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "This card gets +1/+0 for each card in your hand.",
      statMod: {
        target: {
          type: "self",
        },
        attack: {
          type: "count",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["hand"],
          },
        },
      },
    },
    {
      kind: "triggered",
      text: "If you have three or fewer cards in your hand, draw one card.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "allOf",
        conditions: [
          { type: "isAttacker" },
          {
            type: "cardCount",
            target: { type: "card", controller: "friendly", zones: ["hand"] },
            comparison: { operator: "lte", value: 3 },
          },
        ],
      },
      recheckConditionOnResolution: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "At the end of your turn, if you have seven or more cards in your hand, ready another target Clash card you control.",
      trigger: { event: "endOfTurn" },
      condition: {
        type: "allOf",
        conditions: [
          { type: "activeTurn", owner: "friendly" },
          {
            type: "cardCount",
            target: { type: "card", controller: "friendly", zones: ["hand"] },
            comparison: { operator: "gte", value: 7 },
          },
        ],
      },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            zones: ["clash"],
            excludeSelf: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
