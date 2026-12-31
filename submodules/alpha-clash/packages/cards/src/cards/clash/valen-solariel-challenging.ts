import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-challenging.generated.ts";

export const ValenSolarielChallenging = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Gain one health on Challenge.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 1 }],
    },
  ],
});
