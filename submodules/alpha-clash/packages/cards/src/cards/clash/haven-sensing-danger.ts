import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-sensing-danger.generated.ts";

export const HavenSensingDanger = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Return to hand during Counter - Attack to ready a resource.",
      counter: "attack",
      effects: [
        { type: "returnToHand", target: { type: "self" } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "selectCards",
              target: { type: "card", controller: "friendly", zones: ["resource"] },
              min: 1,
              max: 1,
              then: [{ type: "ready", target: { type: "selected", zones: ["resource"] } }],
            },
          ],
        },
      ],
    },
  ],
});
