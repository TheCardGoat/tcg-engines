//
// Torque, Letting it Fly (ac-tp1-029) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-letting-it-fly.generated.ts";

export const TorqueLettingItFly = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      // 603.4: check the resource lead both on entry and on resolution.
      condition: {
        type: "compareResourceCounts",
        controller: "opponent",
        comparedTo: "friendly",
        operator: "gte",
        offset: 2,
      },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [
        {
          type: "sendToOblivion",
          target: { type: "card", controller: "opponent", zones: ["resource"], chosen: true },
        },
      ],
      text: "If an opponent's resource total exceeds yours by two or more, you may send target resource they control to Oblivion.",
    },
  ],
});
