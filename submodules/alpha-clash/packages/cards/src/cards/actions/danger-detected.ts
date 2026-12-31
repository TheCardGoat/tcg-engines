import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/danger-detected.generated.ts";

export const DangerDetected = defineCard(acPrintedCard, {
  effects: [
    {
      type: "turnFaceUp",
      target: {
        type: "card",
        cardTypes: ["accessory"],
        zones: ["accessory"],
        faceDown: true,
        chosen: true,
      },
      bind: "exposed",
      bindOwner: "owner",
    },
    {
      type: "conditional",
      condition: { type: "boundCardHasKeyword", binding: "exposed", keyword: "ambush" },
      then: [{ type: "sendToOblivion", target: { type: "bound", binding: "exposed" } }],
      otherwise: [
        { type: "returnToHand", target: { type: "bound", binding: "exposed" } },
        { type: "discard", controller: "friendly", controllerBinding: "owner", amount: 1 },
      ],
    },
  ],
});
