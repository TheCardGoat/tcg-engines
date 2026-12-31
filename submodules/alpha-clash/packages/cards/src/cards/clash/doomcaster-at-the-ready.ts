import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-at-the-ready.generated.ts";

export const DoomcasterAtTheReady = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Conquer on entry to activate the Portal.",
      trigger: { event: "enterPlay" },
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      recheckConditionOnResolution: true,
      optional: true,
      effects: [{ type: "activatePortal" }],
    },
  ],
});
