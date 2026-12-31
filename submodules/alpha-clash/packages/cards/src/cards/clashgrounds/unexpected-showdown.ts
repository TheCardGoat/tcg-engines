import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/unexpected-showdown.generated.ts";

export const UnexpectedShowdown = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "On entry, you may put a cheap Relic into play from hand to Accumulate.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "selectCards",
          prompt: "Put a Relic into play?",
          target: {
            type: "card",
            zones: ["hand"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["relic"],
            excludeKeywords: ["unrivaled"],
            costAtMost: 2,
          },
          min: 0,
          max: 1,
          then: [
            {
              type: "tutor",
              target: { type: "selected" },
              controller: "friendly",
              destination: "accessoryZone",
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [{ type: "accumulate" }],
            },
          ],
        },
      ],
    },
  ],
});
