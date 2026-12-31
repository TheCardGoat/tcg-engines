import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-intergalactic-titan.generated.ts";

export const AlphaAsterIntergalacticTitan = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "triggered",
      text: "Draw once for the first activation leaving the Portal open.",
      trigger: { event: "portalActivated" },
      condition: { type: "portal", open: true },
      oncePerTurn: true,
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Ready two resources when defeated.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "selectCards",
          target: { type: "card", zones: ["resource"], controller: "friendly" },
          min: 2,
          max: 2,
          then: [{ type: "ready", target: { type: "selected", zones: ["resource"] } }],
        },
      ],
    },
  ],
});
