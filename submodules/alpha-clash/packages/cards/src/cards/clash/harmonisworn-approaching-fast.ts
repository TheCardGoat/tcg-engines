import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-approaching-fast.generated.ts";

export const HarmoniswornApproachingFast = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"] }],
  keywords: ["irrefutable"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      text: "Cannot be obstructed by a Clash card with fewer keywords.",
      effects: [{ type: "requireEqualKeywordsToObstruct" }],
    },
  ],
});
