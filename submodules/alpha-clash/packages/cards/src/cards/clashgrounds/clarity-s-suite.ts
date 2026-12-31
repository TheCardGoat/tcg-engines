import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/clarity-s-suite.generated.ts";

export const ClaritySSuite = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "At the beginning of your turn, foretell one.",
      trigger: { event: "startOfTurn" },
      effects: [{ type: "foretell", controller: "friendly", amount: 1 }],
    },
    {
      kind: "triggered",
      text: "Whenever a Clash enters, you may engage this card to heal target Contender.",
      trigger: { event: "enterPlay" },
      observer: { controller: "any", cardTypes: ["clash"] },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "gainHealth",
          controller: "friendly",
          amount: 1,
          target: { type: "contender", controller: "any", chosen: true },
        },
      ],
    },
  ],
});
