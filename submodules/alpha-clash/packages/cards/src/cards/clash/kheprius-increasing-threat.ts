import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/kheprius-increasing-threat.generated.ts";

export const KhepriusIncreasingThreat = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  abilities: [
    {
      kind: "activated",
      action: true,
      text: "Pay blue to return a Clash card. If it returns, Accumulate.",
      cost: { kind: "resources", cost: { total: 1, pips: { blue: 1 } } },
      effects: [
        {
          type: "selectCards",
          prompt: "Choose a friendly Clash card to return",
          target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
          min: 1,
          max: 1,
          then: [
            { type: "returnToHand", target: { type: "selected" } },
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
