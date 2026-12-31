import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/dreadful-decimation.generated.ts";
export const DreadfulDecimation = defineCard(acPrintedCard, {
  selfCostReduction: {
    optional: true,
    pips: {
      green: {
        type: "count",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
          zones: ["oblivion"],
        },
      },
    },
  },
  effects: [
    {
      type: "modifyStats",
      target: {
        type: "card",
        cardTypes: ["clash"],
        zones: ["clash"],
        attacking: true,
        chosen: true,
      },
      attack: -6,
      defense: -6,
      duration: "endOfClash",
      thenIfDefeated: [
        { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
      ],
    },
  ],
});
