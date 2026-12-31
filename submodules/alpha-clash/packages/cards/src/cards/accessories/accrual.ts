import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/accrual.generated.ts";
export const Accrual = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  ambush: {
    cost: { total: 2, pips: { blue: 2 } },
    counterTags: ["counter-play"],
    effects: [
      {
        type: "attach",
        weapon: { type: "source" },
        host: {
          type: "declared",
          index: 0,
          selector: {
            type: "card",
            cardTypes: ["clash"],
            planets: ["Synthoria"],
            zones: ["clash"],
            chosen: true,
          },
        },
      },
    ],
  },
  conditionalAttachCost: {
    pips: { blue: 1 },
    healthLoss: { amount: 1, unlessHost: { type: "card", planets: ["Synthoria"] } },
  },
  abilities: [
    {
      kind: "static",
      text: "Attached card gets Daunting.",
      grantKeyword: { target: { type: "self" }, keyword: "daunting" },
    },
  ],
});
