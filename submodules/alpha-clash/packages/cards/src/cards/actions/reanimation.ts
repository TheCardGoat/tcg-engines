import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/reanimation.generated.ts";
const revived = {
  type: "declared",
  index: 0,
  selector: {
    type: "card",
    cardTypes: ["clash"],
    zones: ["oblivion"],
    controller: "friendly",
    costAtMost: 1,
    costAtLeast: 1,
  },
} as const;
const recovered = {
  type: "declared",
  index: 1,
  selector: {
    type: "card",
    cardTypes: ["clash"],
    zones: ["oblivion"],
    controller: "friendly",
    costAtLeast: 3,
  },
} as const;
export const Reanimation = defineCard(acPrintedCard, {
  effects: [
    { type: "tutor", controller: "friendly", target: revived, destination: "clash" },
    {
      type: "conditional",
      condition: { type: "playedFrom", zone: "oblivion" },
      then: [{ type: "tutor", controller: "friendly", target: recovered, destination: "hand" }],
    },
  ],
});
