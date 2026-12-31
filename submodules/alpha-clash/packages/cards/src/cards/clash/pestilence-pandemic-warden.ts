import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-pandemic-warden.generated.ts";

export const PestilencePandemicWarden = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Challenge. That Contender's controller discards one. A discarded Clash card gives non-Harbinger Clash cards -2/-2 this turn.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        { type: "discard", controller: "opponent", amount: 1, bind: "discarded" },
        {
          type: "conditional",
          condition: { type: "boundCardType", binding: "discarded", cardTypes: ["clash"] },
          then: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                zones: ["clash"],
                cardTypes: ["clash"],
                excludeAffiliations: ["harbinger"],
              },
              attack: -2,
              defense: -2,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
