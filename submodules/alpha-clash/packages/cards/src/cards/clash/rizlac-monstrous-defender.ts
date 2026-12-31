import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/rizlac-monstrous-defender.generated.ts";

export const RizlacMonstrousDefender = defineCard(acPrintedCard, {
  keywords: ["ambush"],
  counterTags: ["counter-play"],
  ambushCost: {
    default: { total: 3, pips: { blue: 3 } },
    portalOpen: { total: 2, pips: { blue: 2 } },
  },
  abilities: [
    {
      kind: "triggered",
      text: "Change an effect targeting a friendly Discarded Clash to target this card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "redirectEffectToSource",
          from: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            affiliations: ["discarded"],
          },
        },
      ],
    },
  ],
});
