import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/gatekeeping.generated.ts";

export const Gatekeeping = defineCard(acPrintedCard, {
  effects: [
    { type: "activatePortal" },
    { type: "lookTopCard", controller: "friendly", binding: "gatekeeping-top" },
    {
      type: "conditional",
      condition: {
        type: "boundCardType",
        binding: "gatekeeping-top",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
      },
      then: [
        { type: "revealCards", target: { type: "bound", binding: "gatekeeping-top" } },
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "bound", binding: "gatekeeping-top" },
          destination: "hand",
        },
      ],
      otherwise: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "bound", binding: "gatekeeping-top" },
          destination: "oblivion",
        },
      ],
    },
  ],
});
