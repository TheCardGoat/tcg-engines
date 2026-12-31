import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/paul-pursuing-his-dream.generated.ts";

export const PaulPursuingHisDream = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      phase: "primary",
      text: "Send an attached Weapon for Recover 1 on all Alpha Hunter Clash cards this turn.",
      sendCost: {
        amount: 1,
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash", "accessory"],
          cardTypes: ["accessory"],
          subtypes: ["weapon"],
          attached: true,
        },
      },
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter"],
          },
          keyword: "recover",
          value: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
