import type { AcTarget } from "@tcg/alpha-clash-types";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/streaks-engage.generated.ts";
const target = {
  type: "card",
  cardTypes: ["clash"],
  controller: "friendly",
  zones: ["clash"],
} satisfies Extract<AcTarget, { type: "card" }>;
export const StreaksEngage = defineCard(acPrintedCard, {
  targetDeclaration: { target, min: 0, max: 2 },
  effects: [
    {
      type: "addCounters",
      target: { type: "selected", selector: target },
      counter: "streak",
      amount: 1,
    },
  ],
});
