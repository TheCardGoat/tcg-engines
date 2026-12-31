//
// Magnate, Awakened (ac-st-001) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/magnate-awakened.generated.ts";

export const MagnateAwakened = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "(Alpha symbol) Clash cards you control get +0/+1.",
      // Rule 301.3 — the top Contender ability is active at 30 or less health.
      healthThreshold: 30,
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["alpha"],
        },
        attack: 0,
        defense: 1,
      },
    },
    {
      kind: "activated",
      text:
        "Once per turn, during your Primary Phase, you may engage this card. " +
        "If you do, target opponent discards one card.",
      // "You may engage this card. If you do, ..." — engage as the paid cost.
      cost: { kind: "engage", target: { type: "self" } },
      oncePerTurn: true,
      phase: "primary",
      effects: [{ type: "discard", controller: "opponent", amount: 1 }],
    },
  ],
});
