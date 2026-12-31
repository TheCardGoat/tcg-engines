import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/from-trying-to-doing.generated.ts";
const ground = {
  type: "declared",
  index: 0,
  selector: {
    type: "card",
    cardTypes: ["clashground"],
    zones: ["hand"],
    controller: "friendly",
    costAtMost: 5,
  },
} as const;
const body = {
  type: "declared",
  index: 1,
  selector: { type: "card", cardTypes: ["clash"], zones: ["clash"], controller: "friendly" },
} as const;
export const FromTryingToDoing = defineCard(acPrintedCard, {
  selfCostReduction: {
    optional: true,
    pips: {
      green: {
        type: "count",
        target: {
          type: "card",
          cardTypes: ["clashground"],
          zones: ["oblivion"],
          controller: "any",
        },
      },
    },
  },
  effects: [
    { type: "tutor", controller: "friendly", target: ground, destination: "clashground" },
    {
      type: "conditional",
      condition: { type: "movedCountAtLeast", value: 1 },
      then: [{ type: "ready", target: body }],
    },
    { type: "forbidClashgroundPlays", controller: "opponent", duration: "startOfGrantedNextTurn" },
    { type: "banish", target: { type: "self" } },
  ],
});
