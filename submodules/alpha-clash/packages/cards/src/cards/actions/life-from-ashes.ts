import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/life-from-ashes.generated.ts";

export const LifeFromAshes = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["savior"] }],
  effects: [
    {
      type: "bindTarget",
      target: { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true },
      binding: "sent-clash",
      controllerBinding: "recipient",
    },
    { type: "sendToOblivion", target: { type: "bound", binding: "sent-clash" } },
    {
      type: "playerChoice",
      controller: "friendly",
      controllerBinding: "recipient",
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          amount: {
            type: "boundProperty",
            binding: "sent-clash",
            property: "specificResourceCost",
          },
        },
      ],
    },
  ],
});
