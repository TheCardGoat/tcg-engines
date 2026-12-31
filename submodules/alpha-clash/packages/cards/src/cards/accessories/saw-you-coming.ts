import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/saw-you-coming.generated.ts";

const incoming = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["standby"],
  controller: "any",
  chosen: true,
} as const;

export const SawYouComing = defineCard(acPrintedCard, {
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target: incoming },
      then: [
        { type: "negateEnterEffects", target: incoming },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
  ],
});
