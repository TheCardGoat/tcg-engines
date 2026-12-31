//
// CERN Reactor (ac-ac5-092) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/cern-reactor.generated.ts";

export const CernReactor = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If you have one or more ready resources at the end of your turn, you may ready one resource.",
      trigger: {
        event: "endOfTurn",
      },
      condition: {
        type: "resourceCount",
        controller: "friendly",
        comparison: {
          operator: "gte",
          value: 1,
        },
      },
      optional: true,
      oncePerTurn: true,
      effects: [
        {
          type: "ready",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["resource"],
            status: "engaged",
            limit: 1,
          },
        },
      ],
    },
  ],
});
