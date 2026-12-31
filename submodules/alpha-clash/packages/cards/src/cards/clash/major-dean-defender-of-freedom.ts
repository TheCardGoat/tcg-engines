import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/major-dean-defender-of-freedom.generated.ts";

export const MajorDeanDefenderOfFreedom = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Activate the Portal.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "activatePortal" }],
    },
    {
      kind: "static",
      text: "Three Alpha Hunters lock opponents out of the Portal.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clash", "clashground", "contender", "accessory"],
          controller: "friendly",
          affiliations: ["alpha-hunter"],
        },
        comparison: { operator: "gte", value: 3 },
      },
      prohibitOpponentPortal: true,
    },
    {
      kind: "triggered",
      text: "May draw as the turn starts with the Portal closed.",
      trigger: { event: "startOfTurn" },
      condition: { type: "portal", open: false },
      optional: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
