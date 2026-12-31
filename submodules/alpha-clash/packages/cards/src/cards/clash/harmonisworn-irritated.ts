import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/harmonisworn-irritated.generated.ts";

export const HarmoniswornIrritated = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "dealtClashDamageToContender" },
      text: "Challenge: You may return an eligible Synthoria card to the top of your deck.",
      optional: true,
      effects: [
        {
          type: "returnToDeckTop",
          target: {
            type: "declared",
            index: 0,
            optional: true,
            selector: {
              type: "card",
              zones: ["oblivion"],
              controller: "friendly",
              planets: ["Synthoria"],
              costAtMostClashDamageToOpponent: true,
            },
          },
        },
      ],
    },
  ],
});
