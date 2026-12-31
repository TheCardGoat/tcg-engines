import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avarice-grasping-greed.generated.ts";

import { ourRelics } from "../../authoring/nexus.ts";
export const AvariceGraspingGreed = defineCard(acPrintedCard, {
  keywords: ["flight"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "Search your deck on entry for a non-Unrivaled Relic costing four or less, reveal it and take it.",
      effects: [
        {
          type: "selectCards",
          target: { ...ourRelics, zones: ["deck"], costAtMost: 4, excludeKeywords: ["unrivaled"] },
          min: 0,
          max: 1,
          prompt: "Find a non-Unrivaled Relic costing four or less",
          then: [
            { type: "revealCards", target: { type: "selected", zones: ["deck"] } },
            {
              type: "tutor",
              target: { type: "selected", zones: ["deck"] },
              controller: "friendly",
              destination: "hand",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
