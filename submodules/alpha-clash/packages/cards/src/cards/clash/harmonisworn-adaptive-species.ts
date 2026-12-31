import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-adaptive-species.generated.ts";

export const HarmoniswornAdaptiveSpecies = defineCard(acPrintedCard, {
  keywords: ["resonance"],
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attached" },
      text: "Trigger - Attach: Gain the keywords of a Clash card or Contender until end of turn.",
      effects: [
        {
          type: "copyKeywords",
          target: { type: "contenderOrClash", chosen: true },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
