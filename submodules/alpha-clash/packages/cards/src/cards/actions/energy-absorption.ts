import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/energy-absorption.generated.ts";
export const EnergyAbsorption = defineCard(acPrintedCard, {
  effects: [
    {
      type: "grantProtection",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["clash"],
        zones: ["clash"],
        chosen: true,
      },
      damageType: "non-clash",
      duration: "endOfTurn",
      preventedDamageStatBonus: { attack: 1, defense: 1 },
    },
  ],
});
