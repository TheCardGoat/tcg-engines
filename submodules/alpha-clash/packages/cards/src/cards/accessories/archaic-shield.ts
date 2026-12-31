import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/archaic-shield.generated.ts";

export const ArchaicShield = defineCard(acPrintedCard, {
  effects: [
    { type: "foretell", amount: 2, controller: "friendly" },
    { type: "lookTopCard", controller: "friendly", binding: "archaic-top" },
    { type: "revealCards", target: { type: "bound", binding: "archaic-top" } },
    {
      type: "selectCards",
      target: { type: "bound", binding: "archaic-top" },
      moveRequirement: "sendOblivion",
      min: 0,
      max: 1,
      then: [
        {
          type: "sendToOblivion",
          target: { type: "selected", zones: ["deck"] },
          bind: "archaic-sent",
        },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "preventNextGlobalDamage",
              amount: {
                type: "boundProperty",
                binding: "archaic-sent",
                property: "resourceCostTotal",
              },
              damageType: "any",
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
  ],
});
