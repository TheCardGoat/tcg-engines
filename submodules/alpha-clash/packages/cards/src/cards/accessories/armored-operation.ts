import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/armored-operation.generated.ts";

export const ArmoredOperation = defineCard(acPrintedCard, {
  effects: [
    {
      type: "bindTarget",
      binding: "armored-weapon",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["accessory"],
        subtypes: ["weapon"],
        zones: ["oblivion"],
        chosen: true,
      },
    },
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "bound", binding: "armored-weapon" },
      destination: "accessoryZone",
    },
    {
      type: "optionalAttach",
      weapon: { type: "bound", binding: "armored-weapon" },
      host: { type: "card", controller: "friendly", cardTypes: ["clash"], zones: ["clash"] },
      payAttachCost: true,
      then: [
        {
          type: "modifyStats",
          target: { type: "selected", zones: ["clash"] },
          attack: 2,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
