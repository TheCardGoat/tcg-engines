import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/synthorian-caves.generated.ts";

export const SynthorianCaves = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Reduce a Graft activation by one resource of any color.",
      graftReduction: { color: "any", amount: 1 },
    },
    {
      kind: "triggered",
      text: "When a non-token Synthoria Clash card leaves play, pay U to create a Synthorian.",
      trigger: { event: "leavesPlay" },
      observer: { cardTypes: ["clash"], planets: ["Synthoria"], nonToken: true },
      optional: true,
      cost: { kind: "resources", cost: { total: 1, pips: { blue: 1 } } },
      effects: [{ type: "createTokens", token: SYNTHORIAN, amount: 1 }],
    },
  ],
});
