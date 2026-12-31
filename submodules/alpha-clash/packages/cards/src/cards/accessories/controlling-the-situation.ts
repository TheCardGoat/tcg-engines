import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/controlling-the-situation.generated.ts";

export const ControllingTheSituation = defineCard(acPrintedCard, {
  responseCondition: { type: "answeredPlayCardType", cardType: "clash", opponentOnly: true },
  effects: [
    {
      type: "effectGroup",
      effects: [
        {
          type: "chooseTarget",
          prompt: "Choose a friendly Clash to engage",
          target: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
          },
          effects: [
            {
              type: "engage",
              target: {
                type: "card",
                controller: "friendly",
                zones: ["clash"],
                cardTypes: ["clash"],
                chosen: true,
              },
            },
          ],
        },
        {
          type: "engageIncomingClash",
          target: {
            type: "card",
            controller: "opponent",
            zones: ["standby"],
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
  ],
});
