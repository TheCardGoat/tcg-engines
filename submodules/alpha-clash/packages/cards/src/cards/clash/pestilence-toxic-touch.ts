//
// Pestilence, Toxic Touch (ac-sotv-013) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-toxic-touch.generated.ts";

export const PestilenceToxicTouch = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Challenge: Add a Toxic Counter to this card.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "addCounters",
          target: { type: "self" },
          counter: "toxic",
          amount: 1,
        },
      ],
    },
  ],
});
