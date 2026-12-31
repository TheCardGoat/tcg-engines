import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/order-through-chaos.generated.ts";

export const OrderThroughChaos = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["progenitor"] }],
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "activated",
      phase: "resource",
      oncePerTurn: true,
      text: "Instead of deploying, diminish one and put a card from your Oblivion into the Resource Zone.",
      effects: [
        { type: "diminish", controller: "friendly", amount: 1 },
        {
          type: "selectCards",
          min: 1,
          max: 1,
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            canEnterOwnerResource: true,
          },
          moveRequirement: "resource",
          then: [
            {
              type: "tutor",
              target: { type: "selected", zones: ["oblivion"] },
              controller: "friendly",
              destination: "resource",
              countsAsResourceDeployment: true,
            },
          ],
        },
      ],
    },
  ],
});
