import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/suit-up.generated.ts";

export const SuitUp = defineCard(acPrintedCard, {
  effects: [
    {
      type: "selectCards",
      target: {
        type: "card",
        controller: "friendly",
        zones: ["hand"],
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
      },
      min: 0,
      max: 1,
      moveRequirement: "accessory",
      then: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "selected", zones: ["hand"] },
          destination: "accessoryZone",
        },
      ],
    },
    {
      type: "optionalAttach",
      weapon: {
        type: "card",
        controller: "friendly",
        zones: ["accessory"],
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        unattached: true,
      },
      host: {
        type: "card",
        controller: "friendly",
        zones: ["clash"],
        cardTypes: ["clash"],
        affiliations: ["alpha-hunter"],
      },
    },
    { type: "draw", controller: "friendly", amount: 1 },
  ],
});
