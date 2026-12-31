import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/dauntless.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  zones: ["clash"],
  chosen: true,
} satisfies AcTarget;
export const Dauntless = defineCard(acPrintedCard, {
  effects: [
    { type: "addCounters", target, counter: "streak", amount: -2 },
    {
      type: "conditional",
      condition: { type: "countersRemovedCountAtLeast", value: 2 },
      then: [{ type: "ready", target }],
    },
  ],
});
