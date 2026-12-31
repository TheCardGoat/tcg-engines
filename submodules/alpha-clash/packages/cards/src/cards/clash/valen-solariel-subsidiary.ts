import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/valen-solariel-subsidiary.generated.ts";

export const ValenSolarielSubsidiary = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  abilities: [
    {
      kind: "triggered",
      text: "When an opposing effect targets your Clash card, pay WW to change the target?",
      trigger: { event: "targetedByOpponent" },
      optional: true,
      cost: { kind: "resources", cost: { total: 2, pips: { white: 2 } } },
      effects: [{ type: "changeTarget" }],
    },
  ],
});
