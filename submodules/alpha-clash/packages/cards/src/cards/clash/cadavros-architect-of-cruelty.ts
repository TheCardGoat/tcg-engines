//
// Cadavros, Architect of Cruelty (ac-ac6-045) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-architect-of-cruelty.generated.ts";

export const CadavrosArchitectOfCruelty = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If you control a [Thragor], you may draw a card.",
      trigger: { event: "enterPlay" },
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          nameIncludes: "Thragor",
        },
        comparison: { operator: "gte", value: 1 },
      },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
