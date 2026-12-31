import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/chaotic-path.generated.ts";

export const ChaoticPath = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["progenitor", "alpha"] }],
  abilities: [
    {
      kind: "triggered",
      text: "Add a Collection Counter on entry.",
      trigger: { event: "enterPlay" },
      effects: [
        { type: "addCounters", target: { type: "source" }, counter: "collection", amount: 1 },
      ],
    },
    {
      kind: "activated",
      action: true,
      text: "Pay two black to Accumulate and draw.",
      cost: { kind: "resources", cost: { total: 2, pips: { black: 2 } } },
      effects: [{ type: "accumulate" }, { type: "draw", amount: 1, controller: "friendly" }],
    },
  ],
});
