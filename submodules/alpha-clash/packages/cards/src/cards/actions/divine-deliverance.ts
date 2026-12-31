import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/divine-deliverance.generated.ts";

export const DivineDeliverance = defineCard(acPrintedCard, {
  effects: [
    {
      type: "watchDefeat",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
        chosen: true,
      },
      thisClashOnly: true,
      effects: [
        {
          type: "optional",
          prompt: "Send the targeted Clash card to Oblivion?",
          effects: [
            {
              type: "sendToOblivion",
              target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
            },
          ],
        },
      ],
    },
  ],
});
