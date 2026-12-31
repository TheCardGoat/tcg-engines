import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/clarity-acutely-aware.generated.ts";

export const ClarityAcutelyAware = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "May Foretell one on a target player's deck.",
      trigger: { event: "enterPlay" },
      optional: true,
      effects: [
        {
          type: "foretell",
          target: { type: "player", controller: "any", chosen: true },
          amount: 1,
        },
      ],
    },
  ],
});
