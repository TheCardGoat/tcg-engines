import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/haven-always-ready.generated.ts";

export const HavenAlwaysReady = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Ready up to one resource not used for this play.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["resource"],
            excludePaidResources: true,
          },
          min: 0,
          max: 1,
          then: [{ type: "ready", target: { type: "selected", zones: ["resource"] } }],
        },
      ],
    },
  ],
});
