//
// Convergence (ac-ac2-068) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/convergence.generated.ts";

export const Convergence = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Attached Clash card gets +1/+0 and Breakthrough.",
      statMod: {
        target: { type: "self" },
        attack: 1,
      },
      grantKeyword: {
        target: { type: "self" },
        keyword: "breakthrough",
      },
    },
    {
      kind: "triggered",
      text: "At the end of your turn, if the Portal is open, ready attached Clash card.",
      trigger: {
        event: "endOfTurn",
      },
      condition: {
        type: "allOf",
        conditions: [
          { type: "portal", open: true },
          { type: "selfInZone", zone: "clash" },
        ],
      },
      effects: [
        {
          type: "ready",
          target: { type: "self" },
        },
      ],
    },
    {
      kind: "static",
      text: "During your opponent's turn, while this card is in your Accessory Zone, [Conquest] Clash cards you control get +1/+0.",
      condition: {
        type: "allOf",
        conditions: [
          { type: "activeTurn", owner: "opponent" },
          { type: "selfInZone", zone: "accessory" },
        ],
      },
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          nameIncludes: "Conquest",
        },
        attack: 1,
      },
    },
  ],
});
