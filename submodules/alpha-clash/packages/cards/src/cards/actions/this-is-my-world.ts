import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/this-is-my-world.generated.ts";

export const ThisIsMyWorld = defineCard(acPrintedCard, {
  targetDeclaration: {
    target: {
      type: "card",
      zones: ["clash"],
      cardTypes: ["clash"],
      affiliations: ["harbinger"],
      status: "engaged",
    },
    condition: { type: "portal", open: true },
    countX: true,
    upToX: true,
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "portal", open: true },
      then: [
        {
          type: "returnToHand",
          target: {
            type: "selected",
            selector: {
              type: "card",
              zones: ["clash"],
              cardTypes: ["clash"],
              affiliations: ["harbinger"],
              status: "engaged",
            },
          },
        },
      ],
    },
    { type: "optional", prompt: "Activate the Portal?", effects: [{ type: "activatePortal" }] },
  ],
});
