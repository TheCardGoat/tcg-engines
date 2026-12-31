//
// Kheprius, Narrow Escape (ac-ac7-118) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-narrow-escape.generated.ts";

export const KhepriusNarrowEscape = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: If you control a Clashground, the next Accessory you play this turn costs U less.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clashground"],
              zones: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [
            {
              type: "nextCostReduction",
              controller: "friendly",
              amount: 1,
              color: "blue",
              cardTypes: ["accessory"],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Portal: You may return this card to your hand.",
      trigger: { event: "portalActivated" },
      effects: [
        {
          type: "optional",
          prompt: "Return Kheprius, Narrow Escape to your hand?",
          effects: [{ type: "returnToHand", target: { type: "self" } }],
        },
      ],
    },
  ],
});
