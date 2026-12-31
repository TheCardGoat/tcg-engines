import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/i-m-out.generated.ts";
const weapon = {
  type: "declared",
  index: 0,
  selector: {
    type: "card",
    cardTypes: ["accessory"],
    subtypes: ["weapon"],
    zones: ["clash", "accessory"],
    attachedTo: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
  },
} as const;
const ready = {
  type: "declared",
  index: 1,
  optional: true,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"] },
} as const;
export const IMOut = defineCard(acPrintedCard, {
  effects: [
    { type: "sendToOblivion", target: weapon },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [
        {
          type: "preventNextGlobalDamage",
          amount: 2,
          damageType: "clash",
          duration: "endOfTurn",
          source: { cardTypes: ["clash"], controller: "opponent" },
        },
      ],
    },
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: ready },
      then: [
        {
          type: "optional",
          prompt: "Ready the declared Clash card after this Clash?",
          effects: [{ type: "readyAfterClash", target: ready }],
        },
      ],
    },
  ],
});
