import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/magnate-s-trap.generated.ts";
export const MagnateSTrap = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        costAtMost: 2,
        chosen: true,
      },
      bindController: "attacker-controller",
    },
    {
      type: "discard",
      controller: "opponent",
      controllerBinding: "attacker-controller",
      amount: 1,
    },
  ],
});
