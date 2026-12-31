import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/disrupting-presence.generated.ts";

export const DisruptingPresence = defineCard(acPrintedCard, {
  effects: [
    { type: "preventClashDamage" },
    {
      type: "conditional",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["contender"],
          zones: ["contender"],
          exactNames: ["Genesis, Emissary of Chaos"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      then: [
        {
          type: "suppressAbilities",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            zones: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
