//
// Molten Crag (ac-ac4-004) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/molten-crag.generated.ts";

export const MoltenCrag = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Discard one card. Then put up to one target Clash card with an initial resource cost of three or less from your Oblivion into your hand.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "effectGroup",
          effects: [
            { type: "discard", controller: "friendly", amount: 1 },
            {
              type: "returnToHand",
              target: {
                type: "declared",
                index: 0,
                optional: true,
                selector: {
                  type: "card",
                  controller: "friendly",
                  cardTypes: ["clash"],
                  costAtMost: 3,
                  zones: ["oblivion"],
                },
              },
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      text: "Whenever a player discards one or more cards, if there are ten or more cards in their Oblivion, they draw one card.",
      trigger: { event: "cardsDiscarded" },
      condition: {
        type: "cardCount",
        target: { type: "card", controller: "eventSource", zones: ["oblivion"] },
        comparison: { operator: "gte", value: 10 },
      },
      recheckConditionOnResolution: true,
      effects: [{ type: "draw", controller: "eventSource", amount: 1 }],
    },
  ],
});
