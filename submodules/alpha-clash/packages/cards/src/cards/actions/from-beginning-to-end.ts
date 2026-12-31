import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/from-beginning-to-end.generated.ts";
const target = {
  type: "card",
  zones: ["standby"],
  beingPlayed: true,
  costAtMost: 3,
  chosen: true,
} as const;
export const FromBeginningToEnd = defineCard(acPrintedCard, {
  selfCostReduction: {
    optional: true,
    pips: {
      blue: {
        type: "count",
        distinctColors: true,
        target: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
      },
    },
  },
  effects: [
    {
      type: "conditional",
      condition: { type: "targetIsLegal", target },
      then: [
        { type: "sendToOblivion", target },
        { type: "banish", target: { type: "self" } },
      ],
    },
  ],
});
