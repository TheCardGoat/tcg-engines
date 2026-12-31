import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-outskirts.generated.ts";

export const TheOutskirts = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "enterPlay" },
      text: "On entry, remove up to three counters from friendly cards and draw one for each removed.",
      effects: [
        {
          type: "removeCountersAmong",
          min: 0,
          max: 3,
          target: {
            type: "card",
            zones: ["clash", "clashground", "accessory", "contender"],
            controller: "friendly",
          },
          then: [
            { type: "draw", controller: "friendly", amount: { type: "countersRemovedCount" } },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "leavesPlay" },
      text: "Each player discards a card when this leaves play.",
      effects: [{ type: "discard", controller: "any", amount: 1 }],
    },
  ],
});
