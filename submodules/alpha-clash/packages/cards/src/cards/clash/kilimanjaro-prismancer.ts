//
// Kilimanjaro, Prismancer (ac-ac4-013) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kilimanjaro-prismancer.generated.ts";

export const KilimanjaroPrismancer = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, each player discards one card. If the Portal is closed, you discard one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "portal",
            open: true,
          },
          then: [
            {
              type: "discard",
              controller: "any",
              amount: 1,
            },
          ],
          otherwise: [
            {
              type: "discard",
              controller: "friendly",
              amount: 1,
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "This card gets -1/-0 for each card in your hand.",
      statMod: {
        target: {
          type: "self",
        },
        attack: {
          type: "count",
          times: -1,
          target: {
            type: "card",
            controller: "friendly",
            zones: ["hand"],
          },
        },
      },
    },
  ],
});
