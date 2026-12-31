import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/jumping-into-action.generated.ts";

export const JumpingIntoAction = defineCard(acPrintedCard, {
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "declared",
        index: 0,
        selector: { type: "card", zones: ["contender", "clash", "accessory", "clashground"] },
      },
      attack: 1,
      defense: 1,
      duration: "endOfClash",
    },
    {
      type: "tutor",
      target: {
        type: "declared",
        index: 1,
        selector: {
          type: "card",
          cardTypes: ["accessory"],
          zones: ["oblivion"],
          controller: "friendly",
          subtypes: ["contender-weapon"],
          costAtMost: 1,
        },
      },
      controller: "friendly",
      destination: "accessoryZone",
      afterEntering: [
        {
          type: "optionalAttach",
          payAttachCost: true,
          weapon: { type: "selected", zones: ["accessory"] },
          host: { type: "contender", controller: "friendly" },
          then: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      ],
    },
  ],
});
