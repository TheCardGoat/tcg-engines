import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/the-absence-unphased.generated.ts";

export const TheAbsenceUnphased = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  abilities: [
    {
      kind: "static",
      text: "Gain Daunting while the Portal is closed.",
      condition: { type: "portal", open: false },
      grantKeyword: { keyword: "daunting", target: { type: "source" } },
    },
    {
      kind: "triggered",
      text: "Each player discards on Defeat.",
      trigger: { event: "defeated" },
      effects: [{ type: "discard", controller: "any", amount: 1 }],
    },
  ],
});
